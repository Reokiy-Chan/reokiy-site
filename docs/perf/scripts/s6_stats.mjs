// attribution experiment: which CSS/GL feature makes the stats section scroll slow? node s6_stats.mjs base label
import { launch, newPage, summarize, wait } from './harness.mjs'
import fs from 'fs'
const [base, label, from = '13500', to = '17000'] = process.argv.slice(2)
const b = await launch()
const { page } = await newPage(b, { storage: { 'rk-age': String(Date.now()) } })
await page.goto(base + '/', { waitUntil: 'commit' })
await page.waitForFunction(() => performance.now() > 2000 && !document.body.classList.contains('locked'), null, { timeout: 90000, polling: 250 })
await wait(14000)
const cfgs = { base: '', noBackdrop: '*,*::before,*::after{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}', noFilter: '*,*::before,*::after{filter:none!important;mix-blend-mode:normal!important}', noMascotCanvas: '#mascot-layer,#mascot3d,#mascot3d-twin{display:none!important}', noAnim: '*,*::before,*::after{animation:none!important}', allOff: '*,*::before,*::after{backdrop-filter:none!important;filter:none!important;mix-blend-mode:normal!important;animation:none!important}#mascot-layer,#mascot3d,#mascot3d-twin{display:none!important}' }
const out = {}
for (const [k, css] of Object.entries(cfgs)) {
  await page.evaluate((css) => { document.getElementById('__x')?.remove(); const s = document.createElement('style'); s.id = '__x'; s.textContent = css; document.head.appendChild(s) }, css)
  await page.evaluate((f) => scrollTo(0, f), +from); await wait(1500)
  const t0 = await page.evaluate(() => performance.now())
  await page.evaluate(({ from, to }) => new Promise(res => { let y = from, last = performance.now(); const tk = (t) => { y += 700 * Math.min(t - last, 50) / 1000; last = t; scrollTo(0, y); y >= to ? res() : requestAnimationFrame(tk) }; requestAnimationFrame(tk) }), { from: +from, to: +to })
  const t1 = await page.evaluate(() => performance.now())
  const P = await page.evaluate(() => window.__perf)
  const fr = P.frames.filter(f => f.t >= t0 && f.t < t1).map(f => f.dt)
  const avg = fr.reduce((a, b) => a + b, 0) / fr.length; const sorted = [...fr].sort((a, b) => a - b)
  out[k] = { n: fr.length, avg: +avg.toFixed(1), p95: Math.round(sorted[Math.floor(fr.length * .95)]), f32: fr.filter(d => d > 32).length, f100: fr.filter(d => d > 100).length, worst: Math.round(sorted.at(-1)) }
  console.log(k.padEnd(16), JSON.stringify(out[k]))
}
fs.writeFileSync(`E:/linktree/docs/perf/data/s6_${label}.json`, JSON.stringify(out))
await b.close()
