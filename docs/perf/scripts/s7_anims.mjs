import { launch, newPage, wait } from './harness.mjs'
const b = await launch(); const { page } = await newPage(b, { storage: { 'rk-age': String(Date.now()) } })
await page.goto('http://localhost:3480/', { waitUntil: 'commit' })
await page.waitForFunction(() => performance.now() > 2000 && !document.body.classList.contains('locked'), null, { timeout: 90000, polling: 250 })
await wait(8000)
for (const y of [0, 3000, 6000, 9000, 14000, 16000, 17300, 18200, 19000]) {
  await page.evaluate(y => scrollTo(0, y), y); await wait(1200)
  const r = await page.evaluate(() => { const A = document.getAnimations().filter(a => a.playState === 'running'); const inf = A.filter(a => a.effect?.getComputedTiming().iterations === Infinity); const by = {}; for (const a of inf) { const n = a.animationName || a.constructor.name; by[n] = (by[n] || 0) + 1 }
    const bf = [...document.querySelectorAll('*')].filter(e => { const s = getComputedStyle(e); return (s.backdropFilter && s.backdropFilter !== 'none') }); const fl = [...document.querySelectorAll('*')].filter(e => { const s = getComputedStyle(e); return s.filter !== 'none' })
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width > 0 }
    return { running: A.length, infinite: inf.length, top: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 5), backdropVisible: bf.filter(vis).length, backdropTotal: bf.length, filterVisible: fl.filter(vis).length, filterTotal: fl.length } })
  console.log(y, JSON.stringify(r))
}
await b.close()
