// Makes the captures of the book in the commissions room (public/admin-guide/*.webp): real screenshots of the admin with the numbers drawn on.
// Needs the test server freshly seeded (`node tools/testenv.mjs reset`, port 3475: it plays three orders along the belt) and Playwright + Pillow (python) for the webp. Run again when the panel changes.
import { chromium } from 'playwright'
import { readFileSync, mkdirSync } from 'node:fs'
import { createHmac } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const env = Object.fromEntries((readFileSync('.env', 'utf8') + '\n' + (() => { try { return readFileSync('.env.local', 'utf8') } catch { return '' } })()).split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).replace(/^"|"$/g, '')] }))
const pl = Buffer.from(JSON.stringify({ uid: 'root', u: 'root', r: 'root', p: 'all', iat: Date.now() })).toString('base64url')
const tmp = join(tmpdir(), 'guide-shots'); mkdirSync(tmp, { recursive: true })

const B = 'http://localhost:3475', cookie = pl + '.' + createHmac('sha256', env.ADMIN_SECRET).update(pl).digest('hex')
const orders = async () => (await (await fetch(B + '/api/admin/commissions/board', { headers: { cookie: 'admin_session_dev=' + cookie } })).json()).columns.flatMap((c) => c.orders)
const who = async (name) => (await orders()).find((o) => o.client.name === name)
/** something the client does on their side (the fake sign in of the test server) */
const client = async (name, path, body) => {
  const o = await who(name)
  const r = await fetch(`${B}/api/auth/discord/login?as=${o.clientId}&returnTo=/c`, { redirect: 'manual' })
  await fetch(`${B}/api/c/orders/${o.id}/${path}`, { method: 'POST', headers: { cookie: r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; '), 'content-type': 'application/json', origin: B }, body: JSON.stringify(body) })
}
const pick = async (p, name) => { await p.waitForTimeout(4600); await p.locator('.tk, .wait button').filter({ hasText: name }).first().click({ force: true }).catch(() => {}); await p.waitForTimeout(900) }
const go = async (p) => { await p.click('.job .big'); await p.waitForTimeout(3200) }
const room = async (p, name) => { if (!(await p.locator('.door.open').count())) await p.click('.gear'); await p.waitForTimeout(900); if (await p.locator('.rh .lnk').count()) await p.locator('.rh .lnk').click(); await p.waitForTimeout(400); if (name) { await p.locator('.menu0 li button', { hasText: name }).click(); await p.waitForTimeout(900) } }
const WALL = '.ws', BENCH = '.bench'
// id, how to get there (they run in this order, on the orders `testenv up` seeds), the region, and what to number (selector, nth)
const SHOTS = [
  ['price', async (p) => pick(p, 'test-kai'), BENCH, [['.eur'], ['.job .big']]],
  ['more', async (p) => { await p.click('.opt'); await p.waitForTimeout(500) }, BENCH, [['.paper .menu']]],
  ['pay', async (p) => { await p.click('.opt'); await go(p); await client('test-luna', 'message', { text: 'sent it on kofi!! ♡' }); await client('test-luna', 'paid', { which: 'deposit' }); await client('test-mochi', 'paid', { which: 'deposit' }); await pick(p, 'test-luna') }, BENCH, [['.job .big'], ['.job .lnk']]],
  ['room', async () => {}, WALL, [['.belt'], ['.pile .more'], ['.wait button', 0], ['.bench .paper'], ['.sgn']]],
  ['talk', async () => {}, BENCH, [['.log'], ['.say']]],
  ['preview', async (p) => { await go(p); await go(p); await pick(p, 'test-luna') }, BENCH, [['.drop']]],
  ['deliver', async (p) => { await p.setInputFiles('.drop input', 'public/images/logo-320.webp'); await go(p); await client('test-luna', 'preview', { action: 'love' }); await client('test-luna', 'paid', { which: 'rest' }); await pick(p, 'test-luna'); await go(p); await pick(p, 'test-luna') }, BENCH, [['.job .fld'], ['.job .big']]],
  ['door', async (p) => room(p), WALL, [['.menu0 li button', 0], ['.menu0 li button', 6]]],
  ['prices', async (p) => room(p, 'prices'), WALL, [['.tcard .open', 0]]],
  ['shop', async (p) => room(p, 'slots'), WALL, [['.knobs', 0], ['.shop .first', 0]]],
  ['watch', async (p) => room(p, 'social'), WALL, [['.tcard.on input', 0], ['.tcard.on .srow input[type=checkbox]', 0], ['.tcard.on label.first >> nth=1'], ['.tcard.on .open', 0]]],
]

const b = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] })
const ctx = await b.newContext({ viewport: { width: 1300, height: 860 }, deviceScaleFactor: 2 })
await ctx.addCookies([{ name: 'admin_session_dev', value: pl + '.' + createHmac('sha256', env.ADMIN_SECRET).update(pl).digest('hex'), url: 'http://localhost:3475' }])
const p = await ctx.newPage()
await p.goto('http://localhost:3475/admin/commissions', { waitUntil: 'domcontentloaded' })
await p.waitForSelector('.ws .bench', { timeout: 240000 })
await p.waitForTimeout(3000)

const only = process.argv.slice(2) // `node tools/guide-shots.mjs shop watch`: just the pages that need no orders
for (const [id, setup, region, marks] of SHOTS.filter((x) => !only.length || only.includes(x[0]))) {
  await p.evaluate(() => document.querySelectorAll('.gmark').forEach((e) => e.remove()))
  await setup(p)
  const rl = p.locator(region).first()
  await rl.scrollIntoViewIfNeeded()
  await p.waitForTimeout(400)
  const rect = async (loc) => { const r = await loc.boundingBox(); const s = await p.evaluate(() => [scrollX, scrollY]); return r && { x: r.x + s[0], y: r.y + s[1], w: r.width, h: r.height } }
  const box = await rect(rl)
  const found = []
  for (const [sel, nth] of marks) {
    const loc = nth === undefined ? p.locator(sel).first() : p.locator(sel).nth(nth)
    if (!(await loc.count())) { console.warn(' missing', id, sel); continue }
    const r = await rect(loc); if (r) found.push(r)
  }
  await p.evaluate((rs) => rs.forEach((r, i) => {
    const ring = document.createElement('div'); ring.className = 'gmark'
    ring.style.cssText = `position:absolute;left:${r.x - 4}px;top:${r.y - 4}px;width:${r.w + 8}px;height:${r.h + 8}px;border:3px solid #ff2d55;border-radius:12px;box-shadow:0 0 0 2px rgba(0,0,0,.35);pointer-events:none;z-index:99999`
    const n = document.createElement('div'); n.className = 'gmark'; n.textContent = String(i + 1)
    n.style.cssText = `position:absolute;left:${r.x - 18}px;top:${r.y - 18}px;width:28px;height:28px;border-radius:50%;background:#ff2d55;color:#fff;font:800 15px/28px system-ui;text-align:center;box-shadow:0 2px 6px rgba(0,0,0,.5);pointer-events:none;z-index:100000`
    document.body.append(ring, n)
  }), found)
  const pad = 14
  // a wall shot stops a little under the lowest thing it points at; a bench shot is the whole bench
  const low = region === WALL ? Math.min(box.y + box.h, Math.max(...found.map((r) => r.y + r.h), box.y + 150) + 40) : box.y + box.h
  const clip = { x: Math.max(0, box.x - pad), y: Math.max(0, box.y - pad), width: box.w + pad * 2, height: low - box.y + pad * 2 }
  const png = join(tmp, id + '.png')
  await p.screenshot({ path: png, clip, fullPage: true })
  execFileSync('python', ['-c', `from PIL import Image;im=Image.open(r'${png}').convert('RGB');w=min(1300,im.width);im=im.resize((w,round(im.height*w/im.width)));im.save(r'public/admin-guide/${id}.webp','WEBP',quality=84)`])
  console.log(id, found.length + '/' + marks.length, Math.round(clip.width) + 'x' + Math.round(clip.height))
}
await b.close()
