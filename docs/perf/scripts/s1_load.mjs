// S1: cold load of / (age gate -> accept -> loader -> mascot -> hero)
import { launch, newPage, summarize, wait, profStart, profStop, inclusive } from './harness.mjs'
import fs from 'fs'
const [base, label, thr = '1', mode = 'cold'] = process.argv.slice(2)
const throttle = +thr
const b = await launch()
const storage = mode === 'warmage' ? { 'rk-age': String(Date.now()) } : {}
const { ctx, page, cdp } = await newPage(b, { throttle, storage })
const errs = []
page.on('pageerror', e => errs.push(String(e).slice(0, 200)))
await profStart(cdp)
await page.goto(base + '/', { waitUntil: 'commit' })
let gateAt = null, clickAt = null
if (mode !== 'warmage') {
  try { await page.waitForSelector('#gyes', { timeout: 30000 }); gateAt = await page.evaluate(() => performance.now()); await wait(3000)
    await page.evaluate(() => window.__mark('CLICK yes')); clickAt = await page.evaluate(() => performance.now()); const bb = await page.locator('#gyes').boundingBox(); await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2) } catch (e) { errs.push('no gate: ' + e.message.slice(0, 80)) }
}
if (mode !== 'warmage') { try { await page.waitForSelector('.glaunch', { timeout: 20000 }); await page.evaluate(() => window.__mark('CUE launch her')); await wait(700); const lb = await page.locator('.glaunch').boundingBox(); await page.mouse.click(lb.x + lb.width / 2, lb.y + lb.height / 2); await page.evaluate(() => window.__mark('CLICK launch')) } catch (e) { errs.push('no launch cue') } }
// wait for unlock
try { await page.waitForFunction(() => !document.body.classList.contains('locked') && document.body.className !== undefined && performance.now() > 3000, null, { timeout: 60000, polling: 200 }) } catch (e) { errs.push('unlock timeout') }
await page.evaluate(() => window.__mark('UNLOCKED'))
await wait(12000) // twin build, idle work
const P = await page.evaluate(() => window.__perf)
const prof = await profStop(cdp)
const info = await page.evaluate(() => ({ canvases: [...document.querySelectorAll('canvas')].map(c => c.id + ':' + c.width + 'x' + c.height), nav: performance.getEntriesByType('navigation')[0].toJSON(), paint: performance.getEntriesByType('paint').map(p => p.name + '=' + Math.round(p.startTime)), res: performance.getEntriesByType('resource').map(r => ({ n: r.name.replace(/^https?:\/\/[^/]+/, '').slice(0, 100), s: Math.round(r.startTime), d: Math.round(r.duration), enc: r.encodedBodySize, dec: r.decodedBodySize, t: r.initiatorType })) }))
const out = { label, throttle, mode, errs, gateAt, clickAt, summary: summarize(P), P, info, profSelf: prof.self, profInc: inclusive(prof.profile) }
fs.writeFileSync(`E:/linktree/docs/perf/data/s1_${label}_x${throttle}_${mode}.json`, JSON.stringify(out))
// print timeline
const ev = [...P.lt.map(e => ({ t: e.s, k: 'LT', d: e.d })), ...P.marks.map(m => ({ t: m.t, k: 'MARK', n: m.n })), ...P.gl.slow.map(g => ({ t: g.t, k: 'GL', n: g.fn, d: g.d }))].sort((a, b) => a.t - b.t)
for (const e of ev) console.log(String(Math.round(e.t)).padStart(6), e.k, e.n || '', e.d ? Math.round(e.d) + 'ms' : '')
console.log('SUMMARY', JSON.stringify(out.summary), 'canvases', info.canvases.join(','), 'ctx', P.gl.ctx, errs)
console.log('GLcalls', JSON.stringify(Object.fromEntries(Object.entries(P.gl.calls).map(([k, v]) => [k, [v.n, Math.round(v.ms), Math.round(v.max)]]))))
console.log('PROF self ms:'); for (const [k,v] of prof.self.slice(0,18)) console.log(' ', v, k)
console.log('PROF inclusive:'); for (const [k,v] of out.profInc.slice(0,30)) console.log(' ', v, k)
console.log('LOAF top:'); for (const e of [...P.loaf].sort((a, b) => b.d - a.d).slice(0, 8)) console.log(' ', Math.round(e.s), Math.round(e.d), 'bd', Math.round(e.bd), JSON.stringify(e.scripts.sort((a,b)=>b.d-a.d).slice(0, 3)))
await b.close()
