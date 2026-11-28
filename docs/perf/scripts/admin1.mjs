// Admin console perf: node admin1.mjs <base> <label> [throttle=1] [rooms=home,rewards,...]
// login -> console transition, first 15 s per room (fresh page, same session), steady state on home
import { launch, newPage, summarize, wait, profStart, profStop, inclusive } from './harness.mjs'
import fs from 'fs'
const [base, label, thr = '1', roomsArg = 'home,rewards,raffles,accounts,commissions,calendar,stats,security,crew'] = process.argv.slice(2)
const throttle = +thr
const PW = fs.readFileSync(process.env.ADMIN_PW_FILE, 'utf8').trim()
const rooms = roomsArg.split(',')
const b = await launch()
const out = { label, throttle, login: null, rooms: {}, steady: null }
const { ctx, page, cdp } = await newPage(b, { throttle, storage: { 'rk-age': String(Date.now()) } })
const errs = []
page.on('pageerror', e => errs.push(String(e).slice(0, 160)))
const reqs = []
page.on('requestfinished', async r => { try { const t = r.timing(); reqs.push({ u: r.url().replace(/^https?:\/\/[^/]+/, '').slice(0, 70), d: Math.round(t.responseEnd) }) } catch {} })
await page.goto(base + '/admin/login', { waitUntil: 'load' })
await wait(2500)
await page.fill('input[autocomplete=username]', 'claude')
await page.fill('input[type=password]', PW)
await profStart(cdp)
const t0 = await page.evaluate(() => performance.now())
await page.evaluate(() => window.__mark('SUBMIT'))
await page.press('input[type=password]', 'Enter')
await page.waitForURL(u => /\/admin\/?$/.test(new URL(u).pathname), { timeout: 60000 }).catch(e => errs.push('nav ' + e.message.slice(0, 60)))
const t1 = Date.now()
await wait(15000)
const P = await page.evaluate(() => window.__perf)
const prof = await profStop(cdp)
const submitAt = 0
out.login = { summary: summarize(P, submitAt), profInc: inclusive(prof.profile, 35), profSelf: prof.self.slice(0, 15), loaf: [...P.loaf].filter(e => e.s >= submitAt).sort((a, b) => b.d - a.d).slice(0, 8).map(e => ({ s: Math.round(e.s - submitAt), d: Math.round(e.d), bd: Math.round(e.bd), sc: e.scripts.sort((a, b) => b.d - a.d).slice(0, 3) })), lt: P.lt.filter(e => e.s >= submitAt).map(e => [Math.round(e.s - submitAt), Math.round(e.d)]), marks: P.marks.filter(m => m.t >= submitAt - 50).map(m => [Math.round(m.t - submitAt), m.n]).slice(0, 40) }
const info = await page.evaluate(() => ({ canvases: [...document.querySelectorAll('canvas')].map(c => c.id + ':' + c.width + 'x' + c.height), pings: document.querySelectorAll('.ping').length, nodes: document.querySelectorAll('*').length, anims: document.getAnimations().length, glctx: window.__perf.gl.ctx }))
out.login.info = info
// steady state on home: 10 s
await page.evaluate(() => { window.__perf.frames.length = 0 })
await wait(10000)
const P2 = await page.evaluate(() => window.__perf)
const fr = P2.frames.map(f => f.dt).sort((a, c) => a - c)
out.steady = { frames: fr.length, avg: +(fr.reduce((a, c) => a + c, 0) / fr.length).toFixed(2), p50: fr[fr.length >> 1], p95: fr[Math.floor(fr.length * .95)], worst: fr[fr.length - 1], f32: fr.filter(x => x > 32).length, anims: await page.evaluate(() => document.getAnimations().length) }
const state = await ctx.storageState()
await ctx.close()
for (const room of rooms) {
  const n = await b.newContext({ storageState: state, viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  await n.addInitScript((await import('./harness.mjs')).INIT)
  const p = await n.newPage(); const c = await n.newCDPSession(p)
  if (throttle > 1) await c.send('Emulation.setCPUThrottlingRate', { rate: throttle })
  const t = Date.now()
  await p.goto(base + '/admin' + (room === 'home' ? '' : '/' + room), { waitUntil: 'commit' })
  await wait(15000)
  const PP = await p.evaluate(() => window.__perf)
  const inf = await p.evaluate(() => ({ nodes: document.querySelectorAll('*').length, anims: document.getAnimations().length, glctx: window.__perf.gl.ctx, paint: performance.getEntriesByType('paint').map(x => x.name + '=' + Math.round(x.startTime)) }))
  out.rooms[room] = { summary: summarize(PP), inf, lt: PP.lt.map(e => [Math.round(e.s), Math.round(e.d)]).filter(x => x[1] >= 100), loaf: [...PP.loaf].sort((a, b) => b.d - a.d).slice(0, 3).map(e => ({ s: Math.round(e.s), d: Math.round(e.d), sc: e.scripts.sort((a, b) => b.d - a.d).slice(0, 2).map(x => x.d + ':' + (x.fn || x.inv) + '@' + x.url) })) }
  console.log(room, JSON.stringify(out.rooms[room].summary), JSON.stringify(inf))
  await n.close()
}
out.errs = errs
fs.writeFileSync(`E:/linktree/docs/perf/data/admin_${label}_x${throttle}.json`, JSON.stringify(out))
console.log('LOGIN', JSON.stringify(out.login.summary), JSON.stringify(out.login.info))
console.log('LT', JSON.stringify(out.login.lt))
console.log('MARKS', JSON.stringify(out.login.marks))
console.log('STEADY', JSON.stringify(out.steady))
console.log('LOAF'); out.login.loaf.forEach(l => console.log(' ', JSON.stringify(l)))
console.log('INC'); out.login.profInc.slice(0, 30).forEach(([k, v]) => console.log(' ', v, k))
console.log('errs', errs)
await b.close()
