import { MASCOT_OUTFIT, mascotBase } from './config'
import { onSlotsChange, slots } from './registry'

const FOV = 20
const FIT = 1.04 // a little air around head-to-feet
const FADE_MS = 100
const LIGHT_AMBIENT = 1.2

type Box = { l: number; t: number; r: number; b: number }
const area = (b: Box) => Math.max(0, b.r - b.l) * Math.max(0, b.b - b.t)
const inter = (a: Box, b: Box): Box => ({ l: Math.max(a.l, b.l), t: Math.max(a.t, b.t), r: Math.min(a.r, b.r), b: Math.min(a.b, b.b) })
const toBox = (r: DOMRect): Box => ({ l: r.left, t: r.top, r: r.right, b: r.bottom })

/** Ancestors that can clip an absolutely positioned slot: from its containing block upwards. */
function clippers(el: HTMLElement): HTMLElement[] {
  const out: HTMLElement[] = []
  let passedCB = false
  for (let a = el.parentElement; a && a !== document.body && a !== document.documentElement; a = a.parentElement) {
    const cs = getComputedStyle(a)
    if (!passedCB && (cs.position !== 'static' || cs.transform !== 'none')) passedCB = true
    if (passedCB && (cs.overflowX !== 'visible' || cs.overflowY !== 'visible' || cs.clipPath !== 'none')) out.push(a)
  }
  return out
}

/** Resolves to a dispose function. Rejects if WebGL or the load fails. */
export async function startStage(canvas: HTMLCanvasElement, opts: { reduced: boolean }): Promise<() => void> {
  // Read once: life captures the rest pose at creation, so a later preference change is ignored until reload.
  const { reduced } = opts
  const THREE = await import('three')
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
  const { MeshoptDecoder } = await import('three/examples/jsm/libs/meshopt_decoder.module.js')
  const { applyLilMaterials, createLightRig } = await import('./material')
  const { createLife } = await import('./life')

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }) // throws without WebGL
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setClearColor(0x000000, 0)
  renderer.autoClear = false
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.BasicShadowMap // the shader does its own PCSS

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 50)
  const rig = createLightRig(scene)
  const base = mascotBase(MASCOT_OUTFIT).replace(/\/$/, '')

  let root: import('three').Object3D
  let mats: Parameters<typeof applyLilMaterials>[1]
  try {
    const loader = new GLTFLoader()
    loader.setMeshoptDecoder(MeshoptDecoder)
    const [gltf, m] = await Promise.all([
      loader.loadAsync(`${base}/airi.glb`),
      fetch(`${base}/mats.json`).then((r) => {
        if (!r.ok) throw new Error(`mats.json ${r.status}`)
        return r.json()
      }),
    ])
    root = gltf.scene
    mats = m
  } catch (e) {
    renderer.dispose()
    renderer.forceContextLoss()
    throw e
  }
  applyLilMaterials(root, mats, base, rig, { maxTextures: renderer.capabilities.maxTextures })
  scene.add(root)
  // Light theme: she sits on a bright pink page, so lift the ambient ~20 % to read as she does on dark.
  const ambientLight = scene.children.find((c): c is import('three').AmbientLight => (c as import('three').AmbientLight).isAmbientLight)
  const syncTheme = () => {
    if (ambientLight) ambientLight.intensity = document.documentElement.dataset.theme === 'light' ? LIGHT_AMBIENT : 1
  }
  syncTheme()
  const themeMo = new MutationObserver(() => {
    syncTheme()
    wake()
  })
  themeMo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  const life = createLife(root, { reduced }) // once per load
  root.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(root)
  const modelH = box.max.y - box.min.y
  const midY = (box.max.y + box.min.y) / 2
  const dist = (modelH * FIT) / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2))
  camera.position.set(0, midY, dist)
  camera.lookAt(0, midY, 0)

  canvas.style.opacity = '0'
  canvas.style.transition = reduced ? 'none' : `opacity ${FADE_MS}ms linear`

  let vw = 0
  let vh = 0
  const clipCache = new Map<HTMLElement, HTMLElement[]>()
  const resize = () => {
    vw = window.innerWidth
    vh = window.innerHeight
    renderer.setSize(vw, vh, false)
    clipCache.clear()
  }
  const bodyOf = (el: HTMLElement) => (el.querySelector('.body') as HTMLElement | null) ?? el
  const visible = (el: HTMLElement): { full: Box; vis: Box } => {
    const full = toBox(bodyOf(el).getBoundingClientRect())
    let c = clipCache.get(el)
    if (!c) clipCache.set(el, (c = clippers(el)))
    let vis = inter(full, { l: 0, t: 0, r: vw, b: vh })
    for (const a of c) vis = inter(vis, toBox(a.getBoundingClientRect()))
    return { full, vis }
  }
  const pick = (): HTMLElement | null => {
    let best: HTMLElement | null = null
    let bestA = 0
    for (const el of slots().values()) {
      const a = area(visible(el).vis)
      if (a > bestA) {
        best = el
        bestA = a
      }
    }
    return best
  }

  let shown: HTMLElement | null = null
  let switching = false
  let timer = 0
  let raf = 0
  let disposed = false
  let pointer: { x: number; y: number } | null = null
  let last = performance.now()

  const setShown = (el: HTMLElement | null) => {
    shown?.classList.remove('has-3d')
    shown = el
    shown?.classList.add('has-3d')
  }
  const blocked = () => document.hidden || document.body.classList.contains('locked')

  const frame = () => {
    raf = 0
    if (disposed) return
    if (blocked()) {
      canvas.style.opacity = '0'
      setShown(null)
      switching = false
      clearTimeout(timer)
      return // woken by visibilitychange / body class / IO
    }
    const best = pick()
    if (!best && !switching) {
      canvas.style.opacity = '0'
      setShown(null)
      return
    }
    if (best && best !== shown && !switching) {
      if (!shown || reduced) {
        setShown(best)
        canvas.style.opacity = '1'
      } else {
        switching = true
        canvas.style.opacity = '0'
        timer = window.setTimeout(() => {
          switching = false
          if (disposed) return
          setShown(pick())
          canvas.style.opacity = shown ? '1' : '0'
          wake()
        }, FADE_MS)
      }
    }
    renderer.setScissorTest(false)
    renderer.clear()
    if (shown) {
      const { full, vis } = visible(shown)
      const fw = full.r - full.l
      const fh = full.b - full.t
      if (fw > 0 && fh > 0) {
        const now = performance.now()
        life.update((now - last) / 1000, pointer)
        last = now
        camera.aspect = fw / fh
        camera.updateProjectionMatrix()
        if (area(vis) > 0) {
          renderer.setViewport(full.l, vh - full.b, fw, fh)
          renderer.setScissor(vis.l, vh - vis.b, vis.r - vis.l, vis.b - vis.t)
          renderer.setScissorTest(true)
          renderer.render(scene, camera)
        }
      }
    }
    raf = requestAnimationFrame(frame)
  }
  const wake = () => {
    if (disposed || raf) return
    last = performance.now()
    raf = requestAnimationFrame(frame)
  }

  const onMove = (e: PointerEvent) => {
    if (!shown) return
    const r = toBox(bodyOf(shown).getBoundingClientRect())
    const k = (n: number) => Math.max(-1, Math.min(1, n))
    pointer = { x: k((e.clientX - (r.l + r.r) / 2) / (vw * 0.75)), y: k(((r.t + r.b) / 2 - e.clientY) / (vh * 0.75)) }
  }
  const onResize = () => {
    resize()
    wake()
  }

  const io = new IntersectionObserver(wake)
  const observe = () => slots().forEach((el) => io.observe(bodyOf(el)))
  observe()
  const offSlots = onSlotsChange(() => {
    clipCache.clear()
    io.disconnect()
    observe()
    wake()
  })
  const mo = new MutationObserver(wake)
  mo.observe(document.body, { attributes: true, attributeFilter: ['class'] })
  resize()
  window.addEventListener('resize', onResize)
  window.addEventListener('scroll', wake, { passive: true })
  window.addEventListener('pointermove', onMove, { passive: true })
  document.addEventListener('visibilitychange', wake)
  wake()

  return () => {
    disposed = true
    cancelAnimationFrame(raf)
    clearTimeout(timer)
    io.disconnect()
    mo.disconnect()
    themeMo.disconnect()
    offSlots()
    window.removeEventListener('resize', onResize)
    window.removeEventListener('scroll', wake)
    window.removeEventListener('pointermove', onMove)
    document.removeEventListener('visibilitychange', wake)
    slots().forEach((el) => el.classList.remove('has-3d'))
    root.traverse((o) => {
      const m = o as import('three').Mesh
      m.geometry?.dispose()
      const ms = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []
      for (const mat of ms) {
        const u = (mat as import('three').ShaderMaterial).uniforms
        if (u) for (const k in u) (u[k]?.value as { isTexture?: boolean; dispose?: () => void } | null)?.isTexture && u[k].value.dispose()
        mat.dispose()
      }
    })
    renderer.dispose()
    renderer.forceContextLoss()
  }
}
