import { MASCOT_OUTFIT, mascotBase } from './config'
import { onSlotsChange, slots } from './registry'
import { getLoad, setLoad } from './progress'
import { getPose, onPose } from './director'

const FOV = 20
const FIT = 1.04 // a little air around head-to-feet
const FADE_MS = 100
const BLEED = 0.35 // fraction of the slot size the hosted canvas adds on each side, so the old scissor crop shows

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
  setLoad({ state: 'loading', pct: 0, reduced: opts.reduced })
  try {
    return await run(canvas, opts)
  } catch (e) {
    setLoad({ state: 'off' })
    throw e
  }
}

async function run(canvas: HTMLCanvasElement, opts: { reduced: boolean }): Promise<() => void> {
  // Read once: life captures the rest pose at creation, so a later preference change is ignored until reload.
  const { reduced } = opts
  const THREE = await import('three')
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
  const { MeshoptDecoder } = await import('three/examples/jsm/libs/meshopt_decoder.module.js')
  const { applyLilMaterials, createLightRig, setPageLight } = await import('./material')
  const { createLife } = await import('./life')

  // failIfMajorPerformanceCaveat: software GL (SwiftShader/WARP) throws here, so those visitors keep the capsules.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, failIfMajorPerformanceCaveat: true }) // throws without WebGL
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setClearColor(0x000000, 0)
  renderer.autoClear = false
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.BasicShadowMap // the shader does its own PCSS

  // Declared before anything can use them, so an early throw or a late observer callback never hits a TDZ.
  let disposed = false
  let raf = 0
  let timer = 0
  let wake: () => void = () => {}
  const cleanups: (() => void)[] = []
  const dispose = () => {
    if (disposed) return
    disposed = true
    cancelAnimationFrame(raf)
    clearTimeout(timer)
    for (const fn of cleanups.reverse()) {
      try {
        fn()
      } catch {}
    }
  }
  cleanups.push(() => {
    renderer.dispose()
    renderer.forceContextLoss()
  })

  try {
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 50)
    const rig = createLightRig(scene)
    const base = mascotBase(MASCOT_OUTFIT).replace(/\/$/, '')

    // GLB counts for 50% of the progress, textures for the other 50%. Never goes backwards.
    let glbPct = 0
    let texPct = 0
    const report = () => {
      const next = Math.round(glbPct * 50 + texPct * 50)
      if (next > cur) setLoad({ pct: (cur = Math.min(next, 99)) })
    }
    let cur = 0
    const loader = new GLTFLoader()
    loader.setMeshoptDecoder(MeshoptDecoder)
    const [gltf, mats] = await Promise.all([
      loader.loadAsync(`${base}/airi.glb`, (e) => {
        if (e.lengthComputable && e.total > 0) {
          glbPct = Math.min(1, e.loaded / e.total)
          report()
        }
      }),
      fetch(`${base}/mats.json`).then((r) => {
        if (!r.ok) throw new Error(`mats.json ${r.status}`)
        return r.json()
      }),
    ])
    const root = gltf.scene

    // Textures stream in through a manager so she is never revealed half-textured.
    let started = false
    let failedTex = false
    const texReady = new Promise<void>((resolve, reject) => {
      const manager = new THREE.LoadingManager()
      manager.onStart = () => (started = true)
      manager.onProgress = (_u, loaded, total) => {
        if (total > 0) {
          texPct = loaded / total
          report()
        }
      }
      manager.onError = () => (failedTex = true)
      manager.onLoad = () => (failedTex ? reject(new Error('texture load failed')) : resolve())
      applyLilMaterials(root, mats, base, rig, { maxTextures: renderer.capabilities.maxTextures, manager, sticker: true })
      if (!started) resolve()
    })
    await texReady
    scene.add(root)
    cleanups.push(() => {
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
    })
    // She takes her light from the page: tint, shadow colour and rim glow follow the theme.
    const syncTheme = () => setPageLight(rig, document.documentElement.dataset.theme === 'light' ? 'light' : 'dark')
    syncTheme()
    const themeMo = new MutationObserver(() => {
      syncTheme()
      wake()
    })
    themeMo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    cleanups.push(() => themeMo.disconnect())
    glbPct = 1
    texPct = 1
    const life = createLife(root, { reduced }) // once per load
    life.setPose(getPose()) // a pose set before the stage was ready is not lost
    const offPose = onPose((p) => {
      life.setPose(p)
      wake()
    })
    cleanups.push(offPose)
    root.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(root)
    const modelH = box.max.y - box.min.y
    const top = box.max.y
    // Framing per slot (data-shot): full body, or a bust close-up that lets the slot crop her.
    const SHOTS = {
      full: { vh: modelH * FIT, cy: (top + box.min.y) / 2 },
      bust: { vh: modelH * 0.42, cy: top - modelH * 0.2 },
      face: { vh: modelH * 0.22, cy: top - modelH * 0.1 },
      legs: { vh: modelH * 0.55, cy: box.min.y + modelH * 0.28 },
      glass: { vh: modelH * 0.24, cy: top - modelH * 0.15 },
    }
    // k widens the view so the slot box keeps its size inside a bled canvas
    const frameShot = (shot: string | undefined, k = 1) => {
      const f = SHOTS[shot as keyof typeof SHOTS] ?? SHOTS.full
      camera.position.set(0, f.cy, (f.vh * k) / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2)))
      camera.lookAt(0, f.cy, 0)
    }
    frameShot('full')

    // Compile every shader before the first reveal: no first-frame hitch.
    await renderer.compileAsync(scene, camera)
    if (disposed) throw new Error('disposed')
    setLoad({ state: 'ready', pct: 100 })

  canvas.style.opacity = '0'
  canvas.style.transition = reduced ? 'none' : `opacity ${FADE_MS}ms linear`

  let vw = 0
  let vh = 0
  const clipCache = new Map<HTMLElement, HTMLElement[]>()
  let sized = ''
  const layer = canvas.parentElement as HTMLElement // the fixed layer: home of the canvas when no slot hosts her
  const resize = () => {
    vw = window.innerWidth
    vh = window.innerHeight
    sized = ''
    clipCache.clear()
  }
  /** Moves the canvas into a slot (el) or back to the fixed layer (null). Her slot carries her while the page scrolls. */
  const host = (el: HTMLElement | null) => {
    const to = el ?? layer
    if (canvas.parentElement === to) return
    to.appendChild(canvas)
    sized = ''
    if (!el) canvas.style.left = canvas.style.top = canvas.style.width = canvas.style.height = ''
  }
  // Fit the canvas and the drawing buffer to its box: the viewport when fixed, the slot plus bleed when hosted.
  const fit = (cw: number, ch: number, left?: number, top?: number) => {
    const key = `${cw}|${ch}|${left}|${top}`
    if (key === sized) return
    sized = key
    if (left !== undefined && top !== undefined) {
      canvas.style.left = `${left}px`
      canvas.style.top = `${top}px`
      canvas.style.width = `${cw}px`
      canvas.style.height = `${ch}px`
    }
    renderer.setSize(cw, ch, false)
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
  // Intro mode: while the page is locked (gate, loader) only slots marked data-intro draw, above the gate.
  const intro = () => document.body.classList.contains('locked')
  const pick = (): HTMLElement | null => {
    let best: HTMLElement | null = null
    let bestA = 0
    const inIntro = intro()
    for (const el of slots().values()) {
      if (inIntro !== el.hasAttribute('data-intro')) continue
      if (el.hasAttribute('data-away')) continue
      if (inIntro && getLoad().reduced) continue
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
  let pointer: { x: number; y: number } | null = null
  let last = performance.now()

  const setShown = (el: HTMLElement | null) => {
    shown?.classList.remove('has-3d')
    shown = el
    shown?.classList.add('has-3d')
    // Intro slots sit in the gate and loader stacking contexts (clip-path, z-index): she stays on the fixed layer for them.
    host(el && !el.hasAttribute('data-intro') ? el : null)
  }
  const blocked = () => document.hidden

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
    canvas.classList.toggle('intro', intro())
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
      const hosted = canvas.parentElement === shown
      const body = bodyOf(shown)
      // Hosted: layout size (a transformed ancestor scales the canvas along with her). Fixed: the on-screen box.
      const fw = hosted ? body.offsetWidth : full.r - full.l
      const fh = hosted ? body.offsetHeight : full.b - full.t
      if (fw > 0 && fh > 0) {
        const now = performance.now()
        life.update((now - last) / 1000, pointer)
        last = now
        if (hosted) {
          const k = 1 + 2 * BLEED
          const cw = fw * k
          const ch = fh * k
          fit(cw, ch, body.offsetLeft - fw * BLEED, body.offsetTop - fh * BLEED)
          frameShot(shown.dataset.shot, k)
          camera.aspect = cw / ch
          camera.updateProjectionMatrix()
          if (area(vis) > 0) {
            renderer.setViewport(0, 0, cw, ch)
            renderer.render(scene, camera)
          }
        } else {
          fit(vw, vh)
          frameShot(shown.dataset.shot)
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
    }
    raf = requestAnimationFrame(frame)
  }
  wake = () => {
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
  // A slot removed from under her takes the canvas with it: bring her home.
  const homeMo = new MutationObserver(() => {
    if (disposed || canvas.isConnected) return
    host(null)
    wake()
  })
  homeMo.observe(document.body, { childList: true, subtree: true })
  resize()
  window.addEventListener('resize', onResize)
  window.addEventListener('scroll', wake, { passive: true })
  window.addEventListener('pointermove', onMove, { passive: true })
  document.addEventListener('visibilitychange', wake)

  const onLost = (e: Event) => {
    e.preventDefault()
    slots().forEach((el) => el.classList.remove('has-3d'))
    canvas.style.opacity = '0'
    setLoad({ state: 'off' })
    dispose()
  }
  canvas.addEventListener('webglcontextlost', onLost)

  cleanups.push(() => {
    io.disconnect()
    mo.disconnect()
    homeMo.disconnect()
    host(null)
    if (!layer.isConnected) canvas.remove()
    offSlots()
    canvas.removeEventListener('webglcontextlost', onLost)
    window.removeEventListener('resize', onResize)
    window.removeEventListener('scroll', wake)
    window.removeEventListener('pointermove', onMove)
    document.removeEventListener('visibilitychange', wake)
    slots().forEach((el) => el.classList.remove('has-3d'))
  })
  wake()
  return dispose
  } catch (e) {
    dispose()
    slots().forEach((el) => el.classList.remove('has-3d'))
    throw e
  }
}
