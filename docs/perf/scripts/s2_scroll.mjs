// S2: scroll whole page slow + fast. node s2_scroll.mjs base label throttle
import { launch, newPage, summarize, wait, profStart, profStop, inclusive } from './harness.mjs'
import fs from 'fs'
const [base, label, thr = '1'] = process.argv.slice(2); const throttle = +thr
const b = await launch()
const { ctx, page, cdp } = await newPage(b, { throttle, storage: { 'rk-age': String(Date.now()) } })
await page.goto(base + '/', { waitUntil: 'commit' })
await page.waitForFunction(() => performance.now() > 2000 && !document.body.classList.contains('locked'), null, { timeout: 90000, polling: 250 })
await wait(throttle > 1 ? 25000 : 15000) // twin built
await page.evaluate(() => window.scrollTo(0, 0)); await wait(500)
const H = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
const secs = await page.evaluate(() => ['home', 'avatars', 'journey', 'collabs', 'stats', 'commissions', 'raffles', 'music', 'links'].map(id => { const e = document.getElementById(id); if (!e) return [id, -1, -1]; const r = e.getBoundingClientRect(); return [id, Math.round(r.top + scrollY), Math.round(r.bottom + scrollY)] }).concat([['footer', 0, 0]]))
console.log('height', H, JSON.stringify(secs))
await profStart(cdp)
const runScroll = async (name, pps, down = true) => {
  const t0 = await page.evaluate((n) => { window.__mark('scroll ' + n); return performance.now() }, name)
  const step = 50, dy = pps * step / 1000
  let y = down ? 0 : H
  if (!down) await page.evaluate((H) => window.scrollTo(0, H), H)
  await page.mouse.move(700, 450)
  const start = Date.now()
  while (true) {
    const el = (Date.now() - start) / 1000
    const cur = await page.evaluate(() => scrollY)
    if ((down && cur >= H - 2) || (!down && cur <= 2)) break
    if (el > 120) break
    await page.mouse.wheel(0, down ? dy : -dy)
    await wait(step)
  }
  const t1 = await page.evaluate(() => performance.now())
  return [name, t0, t1]
}
const runs = []
runs.push(await runScroll('slow-down', +process.env.SLOW || 900))
await wait(1500)
runs.push(await runScroll('fast-up', +process.env.FAST || 5000, false))
await wait(1000)
runs.push(await runScroll('fast-down', +process.env.FAST || 5000))
await wait(1500)
const P = await page.evaluate(() => window.__perf)
const prof = await profStop(cdp)
const out = { label, throttle, H, secs, runs, summary: summarize(P), P, profSelf: prof.self, profInc: inclusive(prof.profile) }
fs.writeFileSync(`E:/linktree/docs/perf/data/s2_${label}_x${throttle}.json`, JSON.stringify(out))
// per run per section
const secOf = (y) => { let r = 'footer'; for (const [id, a, b] of secs) if (a >= 0 && y >= a - 200 && y < b - 200) r = id; return r }
for (const [name, t0, t1] of runs) {
  console.log('==', name, Math.round(t1 - t0) + 'ms', JSON.stringify(summarize(P, t0, t1)))
  const per = {}
  for (const f of P.frames.filter(f => f.t >= t0 && f.t < t1)) { const k = secOf(f.y); const o = per[k] || (per[k] = { n: 0, f32: 0, f100: 0, worst: 0 }); o.n++; if (f.dt > 32) o.f32++; if (f.dt > 100) o.f100++; if (f.dt > o.worst) o.worst = Math.round(f.dt) }
  for (const k in per) console.log('  ', k.padEnd(12), JSON.stringify(per[k]))
  for (const e of P.lt.filter(e => e.s >= t0 && e.s < t1 && e.d >= 80)) { const f = P.frames.find(f => f.t >= e.s) || {}; console.log('   LT', Math.round(e.s), Math.round(e.d) + 'ms', 'y=' + f.y, secOf(f.y || 0), 'host=' + f.h, 'twin=' + f.w) }
}
console.log('GL slow>8ms', P.gl.slow.length, JSON.stringify(P.gl.slow.slice(0, 5)))
console.log('PROF self'); for (const [k, v] of prof.self.slice(0, 10)) console.log(' ', v, k)
console.log('LOAF top:'); for (const e of [...P.loaf].filter(e => e.s > runs[0][1]).sort((a, b) => b.d - a.d).slice(0, 8)) console.log(' ', Math.round(e.s), Math.round(e.d), 'bd', Math.round(e.bd), JSON.stringify(e.scripts.sort((a, b) => b.d - a.d).slice(0, 2)))
await b.close()
