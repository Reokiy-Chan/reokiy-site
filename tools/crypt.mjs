// Encrypts the art (models, textures, clips, photos, music) inside the public repo, the way git-crypt does, but in plain Node so Vercel can
// decrypt it with nothing installed. Which files: .gitattributes (filter=art). Code stays readable.
//   node tools/crypt.mjs keygen          new key in ~/.reokiy/assets.key (never overwrites one)
//   node tools/crypt.mjs install         once per clone: sets the git filter and decrypts the working copy. From then on add/commit/checkout are as usual
//   node tools/crypt.mjs unlock          decrypts the files on disk (Vercel's build: key in ASSETS_KEY)
//   node tools/crypt.mjs web             Vercel's build, after unlock: seals the models and textures the site serves (lib/art.ts opens them in the page).
//                                        It rewrites public/mascot, so it refuses to run outside Vercel
//   node tools/crypt.mjs check [rev]     fails if a file that should be encrypted is readable in that commit (default HEAD)
// Format: "RKENC1\0" + nonce 12 + tag 16 + AES-256-GCM. The nonce is an HMAC of the content: same file = same bytes, so git sees no false changes.
import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readSync, rmSync, writeFileSync, writeSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

const MAGIC = Buffer.from('RKENC1\0')
const KEY_FILE = process.env.ASSETS_KEY_FILE || join(homedir(), '.reokiy', 'assets.key')
const isEnc = (b) => b.length >= 35 && b.subarray(0, 7).equals(MAGIC)
const git = (...a) => execFileSync('git', a, { maxBuffer: 1 << 30 })

function key() {
  const t = (process.env.ASSETS_KEY || (existsSync(KEY_FILE) ? readFileSync(KEY_FILE, 'utf8') : '')).trim()
  if (!t) return null
  const k = Buffer.from(t, 'base64')
  if (k.length !== 64) throw new Error('the art key must be 64 bytes in base64')
  return { enc: k.subarray(0, 32), mac: k.subarray(32) }
}
const need = () => { const k = key(); if (!k) throw new Error(`no art key: set ASSETS_KEY or put it in ${KEY_FILE}`); return k }

function encrypt(b, k) {
  if (isEnc(b)) return b
  const nonce = createHmac('sha256', k.mac).update(b).digest().subarray(0, 12)
  const c = createCipheriv('aes-256-gcm', k.enc, nonce)
  const body = Buffer.concat([c.update(b), c.final()])
  return Buffer.concat([MAGIC, nonce, c.getAuthTag(), body])
}
function decrypt(b, k) {
  if (!isEnc(b)) return b
  const d = createDecipheriv('aes-256-gcm', k.enc, b.subarray(7, 19))
  d.setAuthTag(b.subarray(19, 35))
  try { return Buffer.concat([d.update(b.subarray(35)), d.final()]) } catch { throw new Error('wrong art key (or a damaged file)') }
}

/** Tracked files with filter=art. */
function artFiles() {
  const files = git('ls-files', '-z')
  const out = execFileSync('git', ['check-attr', '-z', '--stdin', 'filter'], { input: files, maxBuffer: 1 << 30 }).toString().split('\0')
  const r = []
  for (let i = 0; i + 2 < out.length; i += 3) if (out[i + 2] === 'art') r.push(out[i])
  return r
}

const cmds = {
  keygen() {
    if (existsSync(KEY_FILE)) throw new Error(`${KEY_FILE} already exists`)
    mkdirSync(dirname(KEY_FILE), { recursive: true })
    writeFileSync(KEY_FILE, randomBytes(64).toString('base64') + '\n', { mode: 0o600 })
    console.log(`key written to ${KEY_FILE}. Keep a copy in a password manager: without it the art in git cannot be read again.`)
  },
  /** git's long-running filter protocol (gitattributes, "Long Running Filter Process"): one process for every file, instead of one each. */
  filter() {
    const k = need()
    const read = (n) => { const b = Buffer.alloc(n); let o = 0; while (o < n) { const r = readSync(0, b, o, n - o); if (!r) return null; o += r } return b }
    /** Packets up to the flush; null at the end of the input. */
    const packets = () => { const out = []; for (;;) { const h = read(4); if (!h) return null; const n = parseInt(h.toString(), 16); if (n === 0) return out; out.push(read(n - 4)) } }
    const put = (b) => { let o = 0; while (o < b.length) o += writeSync(1, b, o) }
    const pkt = (d) => { const b = Buffer.from(d); put(Buffer.concat([Buffer.from((b.length + 4).toString(16).padStart(4, '0')), b])) }
    const flush = () => put(Buffer.from('0000'))
    packets(); pkt('git-filter-server\n'); pkt('version=2\n'); flush()
    packets(); pkt('capability=clean\n'); pkt('capability=smudge\n'); flush()
    for (let head; (head = packets()); ) {
      const cmd = head.map(String).find((x) => x.startsWith('command=')).trim().slice(8)
      const body = Buffer.concat(packets())
      let out
      try { out = cmd === 'clean' ? encrypt(body, k) : decrypt(body, k) } catch (e) { console.error(`[art] ${e.message}`); pkt('status=error\n'); flush(); continue }
      pkt('status=success\n'); flush()
      for (let i = 0; i < out.length; i += 65516) pkt(out.subarray(i, i + 65516))
      flush(); flush()
    }
  },
  install() {
    need()
    git('config', 'filter.art.process', 'node tools/crypt.mjs filter')
    git('config', 'filter.art.required', 'true') // no key = the commit fails, it never goes out readable
    cmds.unlock()
    git('add', '--renormalize', '--', ...['public', 'art'].filter((d) => existsSync(d))) // refreshes git's idea of the files just decrypted
    console.log('git filter ready')
  },
  unlock() {
    const k = key()
    let n = 0
    for (const f of artFiles()) {
      if (!existsSync(f)) continue
      const b = readFileSync(f)
      if (!isEnc(b)) continue
      if (!k) {
        if (process.env.VERCEL) throw new Error('the art is encrypted and ASSETS_KEY is not set in Vercel')
        return console.warn('[art] encrypted and no key here: the site runs without models, photos and music')
      }
      writeFileSync(f, decrypt(b, k))
      n++
    }
    // the full models are only for the dev studio; the site draws airi.lite.glb. Never deploy them
    if (process.env.VERCEL) for (const f of artFiles()) if (/^public\/mascot\/[^/]+\/airi\.glb$/.test(f)) rmSync(f, { force: true })
    if (n) console.log(`[art] ${n} files decrypted`)
  },
  web() {
    const raw = process.env.ASSETS_KEY?.trim()
    if (!process.env.VERCEL || !raw) return
    const k = createHmac('sha256', Buffer.from(raw, 'base64')).update('web-v1').digest() // app/api/art/route.ts hands out this one, never the repo's
    let n = 0
    for (const f of artFiles()) {
      if (!/^public\/mascot\/[^/]+\/(airi\.lite\.glb|tex\/.+)$/.test(f) || !existsSync(f)) continue
      const b = readFileSync(f)
      if (b.subarray(0, 7).toString() === 'RKWEB1\0') continue
      const nonce = createHmac('sha256', k).update(b).digest().subarray(0, 12)
      const c = createCipheriv('aes-256-gcm', k, nonce)
      writeFileSync(f, Buffer.concat([Buffer.from('RKWEB1\0'), nonce, c.update(gzipSync(b, { level: 9 })), c.final(), c.getAuthTag()]))
      n++
    }
    console.log(`[art] ${n} model files sealed for the web`)
  },
  check(rev = 'HEAD') {
    const art = new Set(artFiles())
    const blobs = git('ls-tree', '-r', '-z', rev).toString().split('\0').map((l) => /^\d+ blob (\w+)\t(.*)$/s.exec(l)).filter((m) => m && art.has(m[2]))
    const all = execFileSync('git', ['cat-file', '--batch'], { input: blobs.map((m) => m[1]).join('\n') + '\n', maxBuffer: 2 ** 31 })
    const bad = []
    let o = 0
    for (const m of blobs) { // "<sha> blob <size>\n<bytes>\n" each
      const nl = all.indexOf(10, o)
      const size = Number(all.subarray(o, nl).toString().split(' ')[2])
      if (!isEnc(all.subarray(nl + 1, nl + 1 + size))) bad.push(m[2])
      o = nl + 2 + size
    }
    if (!blobs.length) throw new Error("no art files found: is .gitattributes missing?")
    if (bad.length) { console.error(`${bad.length} readable:\n${bad.slice(0, 20).join('\n')}`); process.exit(1) }
    console.log(`${blobs.length} art files, all encrypted in ${rev}`)
  },
}
const [cmd, arg] = process.argv.slice(2)
if (!cmds[cmd]) { console.error('usage: node tools/crypt.mjs keygen|install|unlock|web|check [rev]'); process.exit(1) }
try { cmds[cmd](arg) } catch (e) { console.error(`[art] ${e.message}`); process.exit(1) }
