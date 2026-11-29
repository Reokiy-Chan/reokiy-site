// usage: node ffs1.mjs <base> <label> [headed|headless] [path=/]
import { createRequire } from 'module'
const require = createRequire('E:/linktree/')
const { firefox } = require('playwright')
import fs from 'fs'
const [base, label, mode = 'headed', path = '/'] = process.argv.slice(2)
const INIT = (process.env.NOGLHOOK ? 'window.__NOGLHOOK=1;' : '') + `(() => {
  const P = window.__p = { fr: [], hb: [], marks: [] }

  P.gl = { slow: [], calls: {} }
  if (!window.__NOGLHOOK) for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) { if (!C) continue
    for (const n of ['getParameter','getProgramParameter','linkProgram','bufferData','texImage2D','texStorage2D','texSubImage2D','texSubImage3D','readPixels','finish','generateMipmap','compileShader','getShaderParameter','getActiveUniform','getUniformLocation','drawElements','clear','useProgram']) { let o; try { o = C.prototype[n] } catch { continue } if (typeof o !== 'function' || n === 'constructor') continue
      C.prototype[n] = function (...a) { const t0 = performance.now(); const r = o.apply(this, a); const d = performance.now() - t0
        const c = P.gl.calls[n] || (P.gl.calls[n] = { n: 0, ms: 0, max: 0 }); c.n++; c.ms += d; if (d > c.max) c.max = d
        if (d > 25) P.gl.slow.push([Math.round(t0), n, Math.round(d)]); return r } } }

  P.cb = []
  const wrap = (kind, f) => { if (typeof f !== 'function') return f; if (f.__w) return f.__w; const w = function (...a) { const t0 = performance.now(); try { return f.apply(this, a) } finally { const d = performance.now() - t0; if (d > 40) P.cb.push([Math.round(t0), kind, Math.round(d), String(f).replace(/\s+/g, ' ').slice(0, 110)]) } }; f.__w = w; return w }
  for (const k of ['setTimeout', 'setInterval']) { const o = window[k]; window[k] = function (f, ...r) { return o.call(this, wrap(k, f), ...r) } }
  { const o = window.requestAnimationFrame; window.requestAnimationFrame = function (f) { return o.call(this, wrap('raf', f)) } }
  { const o = window.requestIdleCallback; window.requestIdleCallback = function (f, x) { return o.call(this, wrap('ric', f), x) } }
  { const o = EventTarget.prototype.addEventListener; EventTarget.prototype.addEventListener = function (t, f, ...r) { if (f && typeof f === 'object') return o.call(this, t, f, ...r); return o.call(this, t, wrap('ev:' + t, f), ...r) } }
  { const d = Object.getOwnPropertyDescriptor(MessagePort.prototype, 'onmessage'); Object.defineProperty(MessagePort.prototype, 'onmessage', { set(f) { d.set.call(this, wrap('msg', f)) }, get: d.get }) }
  { const gc = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...r) { const t0 = performance.now(); const x = gc.call(this, t, ...r); P.marks.push({ n: 'getContext(' + t + ') #' + (this.id || '?') + ' took ' + Math.round(performance.now() - t0), t: t0 }); return x } }
  window.__mark = n => P.marks.push({ n, t: performance.now() })
  let last = 0
  const tick = t => { if (last) P.fr.push([t, t - last]); last = t; requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
  let h = performance.now()
  const beat = () => { const n = performance.now(); P.hb.push([n, n - h]); h = n; setTimeout(beat, 0) }
  setTimeout(beat, 0)
  const mo = new MutationObserver(ms => { for (const m of ms) {
    if (m.type === 'attributes' && m.target === document.body) P.marks.push({ n: 'body.class=' + document.body.className, t: performance.now() })
    for (const a of m.addedNodes||[]) if (a.id) P.marks.push({ n: '+#' + a.id, t: performance.now() })
  } })
  const go = () => mo.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] })
  if (document.documentElement) go()
})()`
const stat = (P, a, b) => {
  const fr = P.fr.filter(f => f[0] >= a && f[0] < b).map(f => f[1]).sort((x, y) => x - y)
  const hb = P.hb.filter(f => f[0] >= a && f[0] < b).map(f => f[1])
  const dur = (b - a) / 1000
  return { fps: +(fr.length / dur).toFixed(1), f32: fr.filter(x => x > 32).length, f50: fr.filter(x => x > 50).length, f100: fr.filter(x => x > 100).length, worst: Math.round(fr[fr.length - 1] || 0), p95: Math.round(fr[Math.floor(fr.length * .95)] || 0), hbStall50: hb.filter(x => x > 50).length, hbWorst: Math.round(Math.max(0, ...hb)) }
}
const wait = ms => new Promise(r => setTimeout(r, ms))
const b = await firefox.launch({ headless: mode !== 'headed', firefoxUserPrefs: {}, env: process.env.PROF ? { ...process.env, MOZ_PROFILER_STARTUP: '1', MOZ_PROFILER_STARTUP_INTERVAL: '1', MOZ_PROFILER_STARTUP_ENTRIES: '67108864', MOZ_PROFILER_STARTUP_FEATURES: 'js,stackwalk,threads,screenshots', MOZ_PROFILER_STARTUP_FILTERS: 'GeckoMain,Compositor,Renderer,CanvasRenderer', MOZ_PROFILER_SHUTDOWN: 'C:/Users/NICKE/AppData/Local/Temp/claude/76adb2fbf66452be/57da699e-a220-4763-b94c-35e4e64f1540/scratchpad/ff/prof_' + label + '.json' } : process.env })
if (process.env.WARMGPU) { const wc = await b.newContext(); const wp = await wc.newPage(); await wp.goto('about:blank'); await wp.evaluate(() => { const c = document.createElement('canvas'); const g = c.getContext('webgl2', { antialias: true }); g.clear(g.COLOR_BUFFER_BIT); g.finish(); window.__keep = g }); }
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
await ctx.addInitScript(INIT)
const page = await ctx.newPage()
const errs = []
page.on('pageerror', e => errs.push(String(e).slice(0, 160)))
const T = () => page.evaluate(() => performance.now())
await page.goto(base + path, { waitUntil: 'commit' })
const ph = {}
let gate = false
try { await page.waitForSelector('#gyes', { timeout: 30000 }); gate = true } catch { errs.push('no gate') }
let t0 = await T(); await wait(3000)
await page.evaluate(() => window.__mark('CLICK yes'))
const tClick = await T()
if (gate) { const bb = await page.locator('#gyes').boundingBox(); await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2) }
ph.gate = [t0, tClick]
try { await page.waitForSelector('.glaunch', { timeout: 20000 }); await wait(700); const lb = await page.locator('.glaunch').boundingBox(); await page.mouse.click(lb.x + lb.width / 2, lb.y + lb.height / 2) } catch { errs.push('no launch cue') }
try { await page.waitForFunction(() => !document.body.classList.contains('locked') && performance.now() > 3000, null, { timeout: 60000, polling: 200 }) } catch { errs.push('unlock timeout') }
const tUnlock = await T(); await page.evaluate(() => window.__mark('UNLOCKED'))
ph.load = [tClick, tUnlock]
await wait(10000)
const tIdle = await T(); ph.idle = [tUnlock, tIdle]
// scroll to raffles
const has = await page.evaluate(() => !!document.querySelector('#raffles'))
if (has) {
  await page.evaluate(() => window.__mark('SCROLL raffles'))
  await page.evaluate(() => document.querySelector('#raffles').scrollIntoView({ behavior: 'smooth' }))
  await wait(2500)
  const tA = await T(); await wait(5000); const tB = await T()
  ph.raffScroll = [tIdle, tA]; ph.raffIdle = [tA, tB]
}
const P = await page.evaluate(() => window.__p)
const mU = P.marks.find(m => m.t > tClick && m.n === 'body.class=')
if (mU) { ph.loader = [tClick, mU.t]; ph.hero8s = [mU.t, mU.t + 8000]; ph.later = [mU.t + 8000, tIdle]; delete ph.load; delete ph.idle }
const info = await page.evaluate(() => { const c = document.createElement('canvas'); const g = c.getContext('webgl2'); const e = g && g.getExtension('WEBGL_debug_renderer_info'); return { gl: g && g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER), canvases: [...document.querySelectorAll('canvas')].map(c => c.id + ':' + c.width + 'x' + c.height) } })
const out = { label, mode, errs, info, phases: Object.fromEntries(Object.entries(ph).map(([k, v]) => [k, stat(P, v[0], v[1])])) , marks: P.marks.map(m => [Math.round(m.t), m.n]) }
fs.writeFileSync(`E:/linktree/docs/perf/data/ff_${label}.json`, JSON.stringify({ ...out, P: { ...P, fr: P.fr.filter(f => f[1] > 20), hb: P.hb.filter(f => f[1] > 20) } }))
console.log(label, mode, JSON.stringify(info), errs)
console.table(out.phases)
console.log(out.marks.map(m => m.join(' ')).join('\n'))
// worst stalls timeline
console.log('CB slow:');for (const x of P.cb) console.log(x.join(' | '))
console.log('GL slow:', P.gl.slow.map(x=>x.join(':')).join(' '))
console.log('GL totals:', JSON.stringify(Object.entries(P.gl.calls).filter(([k,v])=>v.ms>20).map(([k,v])=>[k,v.n,Math.round(v.ms),Math.round(v.max)])))
console.log('stalls >100ms (frame):', P.fr.filter(f => f[1] > 100).map(f => Math.round(f[0]) + ':' + Math.round(f[1])).join(' '))
console.log('stalls >100ms (heartbeat):', P.hb.filter(f => f[1] > 100).map(f => Math.round(f[0]) + ':' + Math.round(f[1])).join(' '))
await b.close()
