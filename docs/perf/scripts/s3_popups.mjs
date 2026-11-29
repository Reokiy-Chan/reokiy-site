import { launch, newPage, summarize, wait } from './harness.mjs'
import fs from 'fs'
const [base, label, thr = '1'] = process.argv.slice(2); const throttle = +thr
const b = await launch()
const { page } = await newPage(b, { throttle, storage: { 'rk-age': String(Date.now()) } })
await page.goto(base + '/', { waitUntil: 'commit' })
await page.waitForFunction(() => performance.now() > 2000 && !document.body.classList.contains('locked'), null, { timeout: 90000, polling: 250 })
await wait(throttle > 1 ? 22000 : 14000)
const seen = await page.evaluate(() => ({ popups: [...document.querySelectorAll('[role=dialog],.popup,.pop')].map(e => e.id + '.' + e.className).slice(0, 8), pf: !!document.querySelector('.pfme'), enter: !!document.querySelector('#enter'), enterDis: document.querySelector('#enter')?.disabled, promo: !!document.querySelector('[class*=promo]') }))
console.log(JSON.stringify(seen))
const res = []
const win = async (name, fn, ms = 2500) => {
  const t0 = await page.evaluate((n) => { window.__mark('popup:' + n); return performance.now() }, name)
  try { await fn() } catch (e) { console.log('  ! ' + name + ' ' + e.message.slice(0, 100)) }
  await wait(ms)
  const t1 = await page.evaluate(() => performance.now())
  const P = await page.evaluate(() => window.__perf)
  const s = summarize(P, t0, t1); res.push([name, s]); console.log(name.padEnd(18), JSON.stringify(s))
  const top = P.loaf.filter(e => e.s >= t0 && e.s < t1).sort((a, b) => b.d - a.d)[0]
  if (top && top.d > 50) console.log('   loaf', Math.round(top.d), JSON.stringify(top.scripts.sort((a, b) => b.d - a.d).slice(0, 2)))
}
await page.evaluate(() => document.getElementById('raffles')?.scrollIntoView())
await wait(2500)
await win('baseline-raffles', async () => {}, 2000)
await win('redeem-open', async () => { await page.locator('#raffles button:has-text("redeem"), #raffles button:has-text("code")').first().click({ timeout: 3000 }) })
await win('redeem-close', async () => { await page.keyboard.press('Escape') })
await win('raffle-open', async () => { await page.locator('#enter').click({ timeout: 3000, force: true }) })
await win('raffle-close', async () => { await page.keyboard.press('Escape') })
await win('profile-menu', async () => { await page.locator('.pfme').first().click({ timeout: 3000 }) })
await page.keyboard.press('Escape')
await win('commissions-bell', async () => { await page.evaluate(() => document.getElementById('commissions')?.scrollIntoView()); await wait(1500); await page.locator('#bell').click({ timeout: 3000 }) }, 3500)
const P = await page.evaluate(() => window.__perf)
fs.writeFileSync(`E:/linktree/docs/perf/data/s3_${label}_x${throttle}.json`, JSON.stringify({ res, seen, summary: summarize(P) }))
await b.close()
