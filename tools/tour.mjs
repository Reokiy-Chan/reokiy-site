// npm run tour            (o: node tools/tour.mjs [--gate] [--mobile])
// Recorre la home de arriba abajo (loader, alerta +18 opcional, y cada sección con animaciones), se para en varios puntos de
// cada sección y captura fotogramas. Guarda en .crew/tour/<fecha>/: frames/*.png, tour.webm (el recorrido grabado) e index.html
// (rejilla por sección, con la pose que estaba haciendo la mascota y los errores de consola) para revisar qué mejorar.
// --rounds=N repite el recorrido completo N veces seguidas (cada tanda con navegador nuevo, su carpeta -r1, -r2...); con --gate cada tanda pasa por la alerta +18, la lanza y la captura.
// Necesita el servidor de desarrollo en BASE (por defecto http://localhost:3475). env: BASE, W, H, DWELL (ms por punto).
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const BASE = process.env.BASE ?? 'http://localhost:3475'
const GATE = process.argv.includes('--gate')
const MOBILE = process.argv.includes('--mobile')
const LOADER = process.argv.find((a) => a.startsWith('--loader='))?.split('=')[1] // fuerza la disposición del loader (0-3): ?var=loader:N
const ONLY_LOADER = process.argv.includes('--only-loader')
const ROUNDS = +(process.argv.find((a) => a.startsWith('--rounds='))?.split('=')[1] ?? 1)
const W = +(process.env.W ?? (MOBILE ? 390 : 1280)), H = +(process.env.H ?? (MOBILE ? 844 : 720))
const DWELL = +(process.env.DWELL ?? 1200)
// secciones de la home en orden de página (ids del DOM, los mismos que usa el estudio con `goto`)
const SECTIONS = ['home', 'avatars', 'collabs', 'stats', 'commissions', 'raffles', 'music', 'links']
const STEPS = [0, 0.25, 0.5, 0.75, 1] // puntos del recorrido dentro de cada sección (fracción de su largo desplazable)
const SHOTS = 3, GAP = 450 // fotogramas por punto y separación

for (let round = 1; round <= ROUNDS; round++) {
const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19)
const out = path.join('.crew', 'tour', stamp + (MOBILE ? '-mobile' : '') + (ROUNDS > 1 ? '-r' + round : ''))
const fdir = path.join(out, 'frames')
fs.mkdirSync(fdir, { recursive: true })

const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] })
const ctx = await browser.newContext({
  viewport: { width: W, height: H },
  isMobile: MOBILE, hasTouch: MOBILE,
  recordVideo: { dir: out, size: { width: W, height: H } },
})
const p = await ctx.newPage()
const errors = []
p.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
p.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)) })
p.on('requestfailed', (r) => errors.push('request failed: ' + r.url().slice(0, 160)))
if (!GATE) await p.addInitScript(() => { try { localStorage.setItem('rk-age', String(Date.now())) } catch {} ; document.cookie = 'rk_age=1; path=/' })

const shots = [] // { section, label, file, pose, t }
const t0 = Date.now()
let n = 0
const snap = async (section, label) => {
  const file = `${String(++n).padStart(3, '0')}-${section}.png`
  const pose = await p.evaluate(() => { try { return window.__pose?.() ?? null } catch { return null } }).catch(() => null)
  await p.screenshot({ path: path.join(fdir, file) })
  shots.push({ section, label, file, pose: typeof pose === 'string' ? pose : pose ? JSON.stringify(pose) : '', t: Date.now() - t0 })
}

console.log('→', BASE, `${W}x${H}`, GATE ? '(con alerta +18)' : '')
await p.goto(BASE + '/' + (LOADER ? `?var=loader:${LOADER}` : ''), { waitUntil: 'domcontentloaded', timeout: 120000 })
// loader: todo lo que se ve mientras carga, hasta que se va (cada ~350 ms)
for (let i = 0; i < 150; i++) {
  const live = await p.evaluate(() => { const l = document.getElementById('loader'); return !!l && !l.classList.contains('done') })
  if (!live && i > 2) break
  await snap('loader', `carga ${i + 1}`)
  await p.waitForTimeout(200)
}
// tras el loader: la caída al hero (dónde aterriza y de qué tamaño), cada ~350 ms durante ~5 s
for (let i = 0; i < 14; i++) { await snap('llegada', `tras el loader ${i + 1}`); await p.waitForTimeout(150) }
await p.waitForFunction(() => window.__mascotLoad?.().state === 'ready', null, { timeout: 120000, polling: 200 }).catch(() => errors.push('la mascota no llegó a "ready" en 120 s'))
if (GATE) {
  await p.waitForTimeout(1500)
  for (let i = 0; i < 3; i++) { await snap('age', `alerta +18 ${i + 1}`); await p.waitForTimeout(GAP) }
  await p.evaluate(() => document.getElementById('gyes')?.click()).catch(() => errors.push('no encontré #gyes'))
  await p.waitForSelector('.glaunch', { timeout: 90000 }).then(async () => {
    for (let i = 0; i < 6; i++) { await snap('age', `lista para lanzar ${i + 1}`); await p.waitForTimeout(250) } // el fallo de «a un lado y cortada» se ve aquí
    await p.evaluate(() => document.querySelector('.glaunch')?.click())
    for (let i = 0; i < 14; i++) { await snap('age', `lanzamiento ${i + 1}`); await p.waitForTimeout(150) }
  }).catch(() => errors.push('no apareció .glaunch'))
  await p.waitForTimeout(2500)
}
await p.waitForTimeout(2500)

for (const id of ONLY_LOADER ? [] : SECTIONS) {
  const m = await p.evaluate((id) => {
    const el = document.getElementById(id)
    if (!el) return null
    const top = el.getBoundingClientRect().top + scrollY
    return { top, len: Math.max(0, el.offsetHeight - innerHeight) }
  }, id)
  if (!m) { errors.push(`sección #${id} no existe en la página`); continue }
  const steps = m.len < 40 ? [0] : STEPS // sección corta: un solo punto
  for (const s of steps) {
    await p.evaluate((y) => scrollTo({ top: y, behavior: 'smooth' }), Math.round(m.top + m.len * s))
    await p.waitForTimeout(s === 0 ? DWELL + 1500 : DWELL) // la primera vez dejamos que ella llegue
    for (let i = 0; i < SHOTS; i++) { await snap(id, `${Math.round(s * 100)}% · ${i + 1}/${SHOTS}`); await p.waitForTimeout(GAP) }
  }
}
await p.waitForTimeout(500)
const video = await p.video()?.path()
await ctx.close() // cierra y guarda el vídeo
await browser.close()
if (video && fs.existsSync(video)) fs.renameSync(video, path.join(out, 'tour.webm'))

// informe
const bySec = new Map()
for (const s of shots) (bySec.get(s.section) ?? bySec.set(s.section, []).get(s.section)).push(s)
const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const html = `<!doctype html><meta charset=utf-8><title>Recorrido ${stamp}</title>
<style>body{font:14px system-ui;background:#16101a;color:#f3e6ee;margin:0;padding:20px}h1{font-size:20px}h2{margin:28px 0 8px;font-size:16px;color:#ff9cc4}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:10px}figure{margin:0;background:#241a2a;border-radius:8px;overflow:hidden}
img{width:100%;display:block;cursor:zoom-in}figcaption{padding:6px 8px;font-size:12px;color:#c9b3c2}b{color:#fff}.e{background:#3a1420;padding:10px;border-radius:8px;white-space:pre-wrap;font:12px ui-monospace,monospace}
a{color:#9fd}</style>
<h1>Recorrido ${stamp} · ${W}×${H}${MOBILE ? ' (móvil)' : ''}</h1>
<p>${shots.length} fotogramas · <a href="tour.webm">vídeo completo (tour.webm)</a> · clic en una imagen para verla grande</p>
<h2>Errores (${errors.length})</h2><div class=e>${errors.length ? esc([...new Set(errors)].join('\n')) : 'ninguno'}</div>
${[...bySec].map(([sec, list]) => `<h2>${esc(sec)}</h2><div class=g>${list.map((s) => `<figure><a href="frames/${s.file}" target=_blank><img loading=lazy src="frames/${s.file}"></a><figcaption><b>${esc(s.label)}</b> · ${(s.t / 1000).toFixed(1)} s${s.pose ? ' · pose: ' + esc(s.pose) : ''}</figcaption></figure>`).join('')}</div>`).join('')}`
fs.writeFileSync(path.join(out, 'index.html'), html)
console.log(`✓ ${shots.length} fotogramas, ${errors.length} errores\n  ${path.join(out, 'index.html')}`)
}
