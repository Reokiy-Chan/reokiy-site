// Makes the captures of the book in the commissions room (public/admin-guide/*.webp): real screenshots of the admin with the numbers drawn on.
// Needs the test server (`node tools/testenv.mjs up`, port 3475) and Playwright + Pillow (python) for the webp. Run again when the panel changes.
import { chromium } from 'playwright'
import { readFileSync, mkdirSync } from 'node:fs'
import { createHmac } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const env = Object.fromEntries((readFileSync('.env', 'utf8') + '\n' + (() => { try { return readFileSync('.env.local', 'utf8') } catch { return '' } })()).split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).replace(/^"|"$/g, '')] }))
const pl = Buffer.from(JSON.stringify({ uid: 'root', u: 'root', r: 'root', p: 'all', iat: Date.now() })).toString('base64url')
const tmp = join(tmpdir(), 'guide-shots'); mkdirSync(tmp, { recursive: true })

const tab = (p, name) => p.locator('.chans button', { hasText: name }).first().click({ force: true }).then(() => p.waitForTimeout(1200))
const openOrder = async (p) => { await tab(p, 'orders'); await p.locator('.board .card', { hasText: 'photo set' }).first().click({ force: true }); await p.waitForTimeout(1500) }
const WALL = '.cmwallc', mod = (n) => `.cmmodsc .mod >> nth=${n}`
// id, how to get there, the region, and what to number (selector, nth)
const SHOTS = [
  ['room', (p) => tab(p, 'orders'), WALL, [['.chans'], ['.sign'], ['.sign .led'], ['.bookbtn']]],
  ['board', (p) => tab(p, 'orders'), WALL, [['.board .col', 0], ['.board .card', 0], ['.board .card .next', 0]]],
  ['order', openOrder, WALL, [['.order .steps'], ['.nextstep'], ['.order .refs'], ['.chhelp .back']]],
  ['price', openOrder, mod(0), [['.cmmodsc .receipt h4'], ['.cmmodsc form.adj']]],
  ['pay', openOrder, mod(1), [['.cmmodsc .pay button', 0], ['.cmmodsc select.via']]],
  ['talk', openOrder, mod(2), [['.cmmodsc .thread'], ['.cmmodsc .mod >> nth=2 >> form']]],
  ['preview', openOrder, mod(3), [['.cmmodsc .dz']]],
  ['deliver', openOrder, mod(4), [['.cmmodsc .dlv input'], ['.cmmodsc .dlv button']]],
  ['shop', (p) => tab(p, 'shop rules'), WALL, [['.knobs', 0], ['.shop .first', 0], ['details.adv summary']]],
  ['prices', (p) => tab(p, 'prices'), WALL, [['.tcard .open', 0], ['.shop .srow >> nth=3']]],
  ['wait', (p) => tab(p, 'waitlist'), WALL, [['.shop .acts button, .shop button', 0]]],
  ['watch', (p) => tab(p, 'social alerts'), WALL, [['.tcard.on input', 0], ['.tcard.on .srow input[type=checkbox]', 0], ['.tcard.on label.first >> nth=1'], ['.tcard.on .open', 0]]],
]

const b = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] })
const ctx = await b.newContext({ viewport: { width: 1040, height: 900 }, deviceScaleFactor: 2 })
await ctx.addCookies([{ name: 'admin_session_dev', value: pl + '.' + createHmac('sha256', env.ADMIN_SECRET).update(pl).digest('hex'), url: 'http://localhost:3475' }])
const p = await ctx.newPage()
await p.goto('http://localhost:3475/admin/commissions', { waitUntil: 'domcontentloaded' })
await p.waitForSelector('.chans', { timeout: 240000 })
await p.waitForTimeout(3000)
await p.addStyleTag({ content: '.mascot3d,#mascot3d{display:none!important}' }) // the mascot is not part of the lesson

for (const [id, setup, region, marks] of SHOTS) {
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
  // a wall shot stops a little under the lowest thing it points at; a deck shot is the module itself
  const low = region === WALL ? Math.min(box.y + box.h, Math.max(...found.map((r) => r.y + r.h), box.y + 150) + 40) : box.y + box.h
  const clip = { x: Math.max(0, box.x - pad), y: Math.max(0, box.y - pad), width: box.w + pad * 2, height: low - box.y + pad * 2 }
  const png = join(tmp, id + '.png')
  await p.screenshot({ path: png, clip, fullPage: true })
  execFileSync('python', ['-c', `from PIL import Image;im=Image.open(r'${png}').convert('RGB');w=min(1300,im.width);im=im.resize((w,round(im.height*w/im.width)));im.save(r'public/admin-guide/${id}.webp','WEBP',quality=84)`])
  console.log(id, found.length + '/' + marks.length, Math.round(clip.width) + 'x' + Math.round(clip.height))
}
await b.close()
