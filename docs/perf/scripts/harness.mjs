// Perf harness: node harness.mjs <scenario> <base> <label> [throttle=1] [warm=0]
import { createRequire } from 'module'
const require = createRequire('E:/linktree/')
const { chromium } = require('playwright')
import fs from 'fs'

export const INIT = (process.env.NOGL ? 'window.__NOGL=1;' : '') + `
(() => {
  const P = window.__perf = { lt: [], loaf: [], frames: [], marks: [], gl: { ctx: 0, draws: 0, calls: {}, slow: [] }, res: [] }
  const now = () => performance.now()
  window.__mark = (n) => P.marks.push({ n, t: now() })
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) P.lt.push({ s: e.startTime, d: e.duration }) }).observe({ type: 'longtask', buffered: true }) } catch {}
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) { P.loaf.push({ s: e.startTime, d: e.duration, bd: e.blockingDuration, rs: e.renderStart, sd: e.styleAndLayoutStart, scripts: (e.scripts || []).map(x => ({ d: x.duration, inv: x.invoker, it: x.invokerType, fn: x.sourceFunctionName, url: String(x.sourceURL || '').split('/').slice(-3).join('/').slice(-90), cl: x.sourceCharPosition, fd: x.forcedStyleAndLayoutDuration })) }) } }).observe({ type: 'long-animation-frame', buffered: true }) } catch (e) {}
  // frame sampler
  let last = 0
  const tick = (t) => { if (last) { const m = document.getElementById('mascot3d'), w = document.getElementById('mascot3d-twin'); P.frames.push({ t, dt: t - last, y: Math.round(scrollY), h: m && m.parentElement ? m.parentElement.id || 'layer' : '', w: w && w.parentElement ? w.parentElement.id : '' }) } last = t; requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
  // body class / canvas marks
  const mo = new MutationObserver(ms => { for (const m of ms) {
    if (m.type === 'attributes' && m.target === document.body) { P.marks.push({ n: 'body.class=' + document.body.className, t: now() }) }
    for (const a of m.addedNodes||[]) { if (a.id) P.marks.push({ n: '+#' + a.id, t: now() }); else if (a.className && typeof a.className==='string' && /gate|loader|popup|overlay/i.test(a.className)) P.marks.push({ n: '+.' + a.className.slice(0,30), t: now() }) }
    for (const a of m.removedNodes||[]) { if (a.id) P.marks.push({ n: '-#' + a.id, t: now() }) }
  } })
  const startMo = () => mo.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] })
  if (document.documentElement) startMo(); else document.addEventListener('readystatechange', () => { try { startMo() } catch {} }, { once: true })
  // GL instrumentation
  if (!window.__NOGL) {
  const timed = ['texImage2D','texSubImage2D','texStorage2D','compressedTexImage2D','linkProgram','compileShader','getProgramParameter','getShaderParameter','useProgram','bufferData','generateMipmap','readPixels','getProgramInfoLog','createProgram','drawElements','drawArrays','drawElementsInstanced','clear','finish','flush','getError','getActiveUniform','getUniformLocation','getActiveAttrib']
  for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) { if (!C) continue
    for (const n of timed) { const o = C.prototype[n]; if (!o) continue
      C.prototype[n] = function(...a) { const t0 = performance.now(); const r = o.apply(this, a); const d = performance.now() - t0
        const c = P.gl.calls[n] || (P.gl.calls[n] = { n: 0, ms: 0, max: 0 }); c.n++; c.ms += d; if (d > c.max) c.max = d
        if (/^draw/.test(n)) P.gl.draws++; if (n === 'createProgram' || n === 'linkProgram' || n === 'getProgramInfoLog') (P.gl['t_' + n] || (P.gl['t_' + n] = [])).push(Math.round(t0))
        if (d > 8) P.gl.slow.push({ fn: n, d: +d.toFixed(1), t: t0, w: a[3]||a[0]&&a[0].length||undefined }); return r } } }
  }
  const gc = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function(t, ...r) { const x = gc.call(this, t, ...r); if (x && /webgl/.test(t)) { P.gl.ctx++; P.marks.push({ n: 'glctx#' + (this.id||'?'), t: performance.now() }) } return x }
})()
`

export async function launch({ throttle = 1 } = {}) {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--enable-zero-copy', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--enable-unsafe-webgpu'] })
  return browser
}
export async function newPage(browser, { throttle = 1, init = INIT, storage = {}, viewport = { width: 1440, height: 900 } } = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 })
  await ctx.addInitScript(init)
  if (Object.keys(storage).length) await ctx.addInitScript((s) => { for (const k in s) try { localStorage.setItem(k, s[k]) } catch {} }, storage)
  const page = await ctx.newPage()
  const cdp = await ctx.newCDPSession(page)
  if (throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle })
  await cdp.send('Network.enable')
  return { ctx, page, cdp }
}
export const summarize = (P, from = 0, to = Infinity) => {
  const lt = P.lt.filter(e => e.s >= from && e.s < to)
  const fr = P.frames.filter(f => f.t >= from && f.t < to)
  const loaf = P.loaf.filter(e => e.s >= from && e.s < to)
  return {
    longtasks: lt.length, lt50: lt.filter(e => e.d >= 50).length, ltWorst: Math.round(Math.max(0, ...lt.map(e => e.d))), ltTotal: Math.round(lt.reduce((a, e) => a + e.d, 0)),
    frames: fr.length, f32: fr.filter(f => f.dt > 32).length, f100: fr.filter(f => f.dt > 100).length, f250: fr.filter(f => f.dt > 250).length, fWorst: Math.round(Math.max(0, ...fr.map(f => f.dt))),
    loaf: loaf.length, loafWorst: Math.round(Math.max(0, ...loaf.map(e => e.d)))
  }
}
export const wait = (ms) => new Promise(r => setTimeout(r, ms))

export async function profStart(cdp) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 400 }); await cdp.send('Profiler.start') }
export async function profStop(cdp, windows = []) {
  const { profile } = await cdp.send('Profiler.stop')
  const nodes = new Map(profile.nodes.map(n => [n.id, n]))
  const t0 = profile.startTime / 1000 // ms (monotonic, same clock base as timeOrigin? no) 
  // aggregate self time by function
  const self = new Map(); let t = profile.startTime
  const byWin = windows.map(() => new Map())
  profile.samples.forEach((id, i) => { t += profile.timeDeltas[i]; const n = nodes.get(id); const cf = n.callFrame; const key = (cf.functionName || '(anon)') + ' @' + String(cf.url || '').split('/').slice(-2).join('/') + ':' + cf.lineNumber + ':' + cf.columnNumber
    const dt = (profile.timeDeltas[i + 1] ?? 400) / 1000
    self.set(key, (self.get(key) || 0) + dt) })
  return { self: [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => [k, +v.toFixed(0)]), startTime: profile.startTime, profile }
}

export function inclusive(profile, topN = 40) {
  const nodes = new Map(profile.nodes.map(n => [n.id, n])); const parent = new Map()
  for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id)
  const inc = new Map()
  profile.samples.forEach((id, i) => { const dt = (profile.timeDeltas[i + 1] ?? 400) / 1000; const seen = new Set()
    for (let x = id; x; x = parent.get(x)) { const cf = nodes.get(x).callFrame; const key = (cf.functionName || '(anon)') + ' @' + String(cf.url || '').split('/').slice(-2).join('/') + ':' + cf.lineNumber + ':' + cf.columnNumber; if (seen.has(key)) continue; seen.add(key); inc.set(key, (inc.get(key) || 0) + dt) } })
  return [...inc.entries()].filter(([k]) => !/^\(root\)|^\(program\)|^\(idle\)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, topN).map(([k, v]) => [k, Math.round(v)])
}
