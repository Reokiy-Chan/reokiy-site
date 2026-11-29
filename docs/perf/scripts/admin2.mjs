// Admin steady-state frame experiments on home: node admin2.mjs <base> [throttle=4]
import { launch, wait, INIT } from './harness.mjs'
import fs from 'fs'
const [base, thr = '4', only = ''] = process.argv.slice(2)
const PW = fs.readFileSync(process.env.ADMIN_PW_FILE, 'utf8').trim()
const b = await launch()
let ctx = await b.newContext({ viewport: { width: 1440, height: 900 } })
const p0 = await ctx.newPage()
await p0.goto(base + '/admin/login'); await wait(1500)
await p0.fill('input[autocomplete=username]', 'claude'); await p0.fill('input[type=password]', PW); await p0.press('input[type=password]', 'Enter')
await p0.waitForURL(u => /\/admin\/?$/.test(new URL(u).pathname), { timeout: 60000 })
const state = await ctx.storageState(); await ctx.close()
const variants = {
  base: {},
  nomascot: { block: /mascot/ },
  noanim: { css: '*,*::before,*::after{animation:none!important;transition:none!important}' },
  nobackdrop: { css: '*{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}' },
  nofilter: { css: '*{filter:none!important;mix-blend-mode:normal!important}' },
  nomascot_noanim: { block: /mascot/, css: '*,*::before,*::after{animation:none!important;transition:none!important}' },
}
for (const [name, v] of Object.entries(variants)) {
  if (only && !only.split(',').includes(name)) continue
  const c = await b.newContext({ storageState: state, viewport: { width: 1440, height: 900 } })
  await c.addInitScript(INIT)
  if (v.block) await c.route(u => /\/_next\/static\/chunks\//.test(u.pathname) && v.block.test(u.pathname), r => r.abort())
  const p = await c.newPage(); const cd = await c.newCDPSession(p)
  await cd.send('Emulation.setCPUThrottlingRate', { rate: +thr })
  await p.goto(base + '/admin', { waitUntil: 'commit' })
  await wait(14000)
  if (v.css) await p.addStyleTag({ content: v.css })
  await wait(500)
  await p.evaluate(() => { window.__perf.frames.length = 0 })
  await wait(8000)
  const r = await p.evaluate(() => { const f = window.__perf.frames.map(x => x.dt).sort((a, b) => a - b); return { n: f.length, avg: +(f.reduce((a, b) => a + b, 0) / f.length).toFixed(1), p50: +f[f.length >> 1].toFixed(1), p95: +f[Math.floor(f.length * .95)].toFixed(1), anims: document.getAnimations().length, canv: document.querySelectorAll('#mascot3d').length } })
  console.log(name, JSON.stringify(r)); await c.close()
}
await b.close()
