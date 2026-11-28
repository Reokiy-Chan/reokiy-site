// generic page tour: load, idle, slow scroll to bottom, back up fast. node s4_tour.mjs url label throttle
import { launch, newPage, summarize, wait, profStart, profStop, inclusive } from './harness.mjs'
import fs from 'fs'
const [url, label, thr = '1'] = process.argv.slice(2); const throttle = +thr
const b = await launch()
const { page, cdp } = await newPage(b, { throttle })
await profStart(cdp)
await page.goto(url, { waitUntil: 'commit' })
await wait(throttle > 1 ? 9000 : 6000)
await page.evaluate(() => window.__mark('loaded-idle'))
const info = await page.evaluate(() => ({ H: document.documentElement.scrollHeight - innerHeight, canv: [...document.querySelectorAll('canvas')].map(c => c.id + ':' + c.width + 'x' + c.height), sections: [...document.querySelectorAll('section,footer,[id]')].filter(e => e.getBoundingClientRect().height > 300).slice(0, 14).map(e => [e.tagName + '#' + e.id, Math.round(e.getBoundingClientRect().top + scrollY), Math.round(e.getBoundingClientRect().height)]) }))
console.log(JSON.stringify(info))
const run = async (name, pps, down) => { const t0 = await page.evaluate(n => { window.__mark(n); return performance.now() }, name)
  await page.evaluate(({ pps, down, H }) => new Promise(res => { let y = down ? 0 : H; scrollTo(0, y); let last = performance.now(); const st = last; const tk = (t) => { const dt = t - last; last = t; y += (down ? 1 : -1) * pps * Math.min(dt, 50) / 1000; scrollTo(0, y); if ((down && y >= H) || (!down && y <= 0) || t - st > 80000) res(); else requestAnimationFrame(tk) }; requestAnimationFrame(tk) }), { pps, down, H: info.H })
  return [name, t0, await page.evaluate(() => performance.now())] }
const runs = [await run('slow-down', 800, true), await run('fast-up', 5000, false)]
await wait(1000)
const P = await page.evaluate(() => window.__perf)
const prof = await profStop(cdp)
const secOf = (y) => { let r = '-'; for (const [n, t, h] of info.sections) if (y >= t - 200 && y < t + h - 200) r = n; return r }
console.log('LOAD', JSON.stringify(summarize(P, 0, runs[0][1])))
for (const [n, t0, t1] of runs) { console.log(n, Math.round(t1 - t0) + 'ms', JSON.stringify(summarize(P, t0, t1)))
  const per = {}; for (const f of P.frames.filter(f => f.t >= t0 && f.t < t1)) { const k = secOf(f.y); const o = per[k] || (per[k] = { n: 0, f32: 0, f100: 0, worst: 0 }); o.n++; if (f.dt > 32) o.f32++; if (f.dt > 100) o.f100++; if (f.dt > o.worst) o.worst = Math.round(f.dt) }
  for (const k in per) console.log('  ', k.padEnd(22), JSON.stringify(per[k])) }
console.log('LT>100:', P.lt.filter(e => e.d > 100).map(e => Math.round(e.s) + '+' + Math.round(e.d)).join(' '))
console.log('LOAF top:'); for (const e of [...P.loaf].sort((a, b) => b.d - a.d).slice(0, 6)) console.log(' ', Math.round(e.s), Math.round(e.d), 'bd', Math.round(e.bd), JSON.stringify(e.scripts.sort((a, b) => b.d - a.d).slice(0, 2)))
console.log('PROF self'); for (const [k, v] of prof.self.slice(0, 8)) console.log(' ', v, k)
const res = await page.evaluate(() => performance.getEntriesByType('resource').map(r => ({ n: r.name.replace(/^https?:\/\/[^/]+/, '').slice(0, 90), enc: r.encodedBodySize, dec: r.decodedBodySize, t: r.initiatorType, s: Math.round(r.startTime), d: Math.round(r.duration) })).sort((a, b) => b.dec - a.dec).slice(0, 12))
for (const r of res) console.log('  RES', JSON.stringify(r))
fs.writeFileSync(`E:/linktree/docs/perf/data/s4_${label}_x${throttle}.json`, JSON.stringify({ info, runs, summary: summarize(P), P, res }))
await b.close()
