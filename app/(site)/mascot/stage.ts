import { MASCOT_OUTFIT, mascotBase } from './config'
import { onSlotsChange, slots } from './registry'
import { getLoad, setLoad } from './progress'
import { getPose, getTwinPose, onPose, onTwinPose, setPose, type Pose } from './director'
import { direction, startBox, travel } from './travel'

const FOV = 20
const FIT = 1.04 // a little air around head-to-feet
const FADE_MS = 100
// fraction of the slot size the canvas adds on each side: room for arms, hair and big poses, so the box edge never
// crops her mid-move. Keep the fade masks in base.css in sync.
const BLEED = 0.6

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
  let wake: () => void = () => {}
  const cleanups: (() => void)[] = []
  const dispose = () => {
    if (disposed) return
    disposed = true
    cancelAnimationFrame(raf)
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
    // Shader programs don't depend on texture pixels: compile them (seconds for lil + PCSS) while the textures download.
    // Compiled with the scene's lights so the programs match the real render. No first-frame hitch.
    const compiled = renderer.compileAsync(root, new THREE.PerspectiveCamera(FOV, 1, 0.1, 50), scene)
    await texReady
    // upload every texture now, before she is revealed, instead of on her first frame
    const uploaded = new Set<import('three').Texture>()
    root.traverse((o) => {
      const m = (o as import('three').Mesh).material
      for (const mat of Array.isArray(m) ? m : m ? [m] : []) {
        const u = (mat as import('three').ShaderMaterial).uniforms
        if (u) for (const k in u) { const v = u[k]?.value as import('three').Texture | null; if (v?.isTexture && !uploaded.has(v)) { uploaded.add(v); renderer.initTexture(v) } }
      }
    })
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
    // k widens the view so the slot box keeps its size inside a bled canvas; t blends from one shot to another
    const frameShot = (shot: string | undefined, k = 1, to?: string, t = 0) => {
      const f = SHOTS[shot as keyof typeof SHOTS] ?? SHOTS.full
      const g = to === undefined ? f : (SHOTS[to as keyof typeof SHOTS] ?? SHOTS.full)
      const vh = f.vh + (g.vh - f.vh) * t
      const cy = f.cy + (g.cy - f.cy) * t
      camera.position.set(0, cy, (vh * k) / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2)))
      camera.lookAt(0, cy, 0)
    }
    frameShot('full')

    await compiled
    if (disposed) throw new Error('disposed')
    setLoad({ state: 'ready', pct: 100 })

  canvas.style.opacity = '0'
  canvas.style.transition = reduced ? 'none' : `opacity ${FADE_MS}ms linear`

  let vw = 0
  let vh = 0
  const clipCache = new Map<HTMLElement, HTMLElement[]>()
  let sized = ''
  let bufKey = ''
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
    } else if (canvas.style.left) canvas.style.left = canvas.style.top = canvas.style.width = canvas.style.height = ''
    const sk = `${cw}|${ch}`
    if (sk !== bufKey) {
      bufKey = sk
      renderer.setSize(cw, ch, false) // reallocates the drawing buffer: only when the size really changed
    }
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
    // A gag slot (data-overlay) in view wins over every section slot.
    if (!inIntro)
      for (const el of slots().values()) {
        if (!el.hasAttribute('data-overlay') || el.hasAttribute('data-away') || el.hasAttribute('data-twin')) continue
        const a = area(visible(el).vis)
        if (a > bestA) {
          best = el
          bestA = a
        }
      }
    if (best) return best
    for (const el of slots().values()) {
      if (el.hasAttribute('data-twin')) continue // her twin's slot: drawn by drawTwin, never by her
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
  let pointer: { x: number; y: number } | null = null
  let last = performance.now()
  // Travel: she flies inside the target slot (so she is already on the layer she lands on, and rides the page when it
  // scrolls), in coordinates local to that slot. Intro targets keep the fixed layer, where local = screen.
  let trav: { target: HTMLElement; ctrl: AbortController; mine: Pose | null; space: HTMLElement | null } | null = null
  let tl: DOMRect | null = null // her current box while travelling, local to trav.space
  // screen <-> slot-local: the slot's on-screen origin, and its scale when a transformed ancestor resizes it
  const frameOf = (sp: HTMLElement | null) => {
    if (!sp) return { x: 0, y: 0, s: 1 }
    const r = sp.getBoundingClientRect()
    return { x: r.left, y: r.top, s: sp.offsetWidth > 0 ? r.width / sp.offsetWidth || 1 : 1 }
  }
  const toLocal = (b: DOMRect, sp: HTMLElement | null) => {
    const f = frameOf(sp)
    return new DOMRect((b.left - f.x) / f.s, (b.top - f.y) / f.s, b.width / f.s, b.height / f.s)
  }
  const toScreen = (b: DOMRect, sp: HTMLElement | null) => {
    const f = frameOf(sp)
    return new DOMRect(f.x + b.left * f.s, f.y + b.top * f.s, b.width * f.s, b.height * f.s)
  }
  /** Her travel box on screen right now (the slot may have scrolled since the last frame). */
  const tbScreen = () => (trav && tl ? toScreen(tl, trav.space) : null)
  let tshot: { from?: string; to?: string; t: number } = { t: 0 }
  let seen: { box: DOMRect; shot?: string } | null = null // where she last was drawn in a slot
  let gone: { box: DOMRect; shot?: string } | null = null // where she left from, while no slot shows her

  const setShown = (el: HTMLElement | null) => {
    shown?.classList.remove('has-3d')
    shown = el
    shown?.classList.add('has-3d')
    // Intro slots sit in the gate and loader stacking contexts (clip-path, z-index): she stays on the fixed layer for them.
    host(el && !el.hasAttribute('data-intro') ? el : null)
  }
  const cancelTravel = () => {
    if (!trav) return
    trav.ctrl.abort()
    if (trav.mine && getPose() === trav.mine) setPose('idle') // the flight pose must not outlive the flight
    trav.target.classList.remove('has-3d')
    delete canvas.dataset.trav
    trav = null
    tl = null
  }
  const blocked = () => document.hidden

  /** Flies her to `target` from the old slot rect, her current travel box, or the screen edge nearest to where she left. */
  const beginTravel = (target: HTMLElement, from: DOMRect | null, fromShot: string | undefined, near: DOMRect | null) => {
    setShown(null)
    const ctrl = new AbortController()
    const space = target.hasAttribute('data-intro') ? null : target
    trav = { target, ctrl, mine: null, space }
    host(space) // same stacking context she lands in: no layer swap on arrival
    canvas.dataset.trav = ''
    target.classList.add('has-3d')
    canvas.style.opacity = '1'
    const toRect = () => toLocal(bodyOf(target).getBoundingClientRect(), space)
    const start = toLocal(startBox(from, bodyOf(target).getBoundingClientRect(), near), space)
    tl = start
    tshot = { from: fromShot, to: target.dataset.shot, t: 0 }
    // A role pose a section already set on arrival keeps playing through the flight; otherwise pick one from the move.
    const { dx, dy } = direction(start, toRect())
    const want: Pose = Math.abs(dx) >= Math.abs(dy) ? 'runSkid' : dy > 0 ? 'dropSquash' : 'rideIn'
    const cur = getPose()
    const mine = cur === 'idle' || cur === 'walkOff' ? want : null
    if (mine) setPose(mine)
    trav.mine = mine
    travel(start, toRect, {
      fromShot,
      toShot: target.dataset.shot,
      near,
      signal: ctrl.signal,
      onFrame: (box, t) => {
        tl = box
        tshot.t = t
        // the expo ease is visually there by now: the travel pose is done, the section's own pose can take over
        if (t >= 0.98 && mine && getPose() === mine) setPose('idle')
      },
    }).then(() => {
      if (ctrl.signal.aborted || disposed) return
      trav = null
      delete canvas.dataset.trav
      tl = null
      setShown(target)
      if (mine && getPose() === mine) setPose('idle')
      if (!target.hasAttribute('data-intro')) delete canvas.dataset.arrive
      target.dispatchEvent(new Event('mascot:landed'))
      wake()
    })
  }

  // The twin: a clone of her (shared geometry, materials and textures) on a second canvas and renderer, for gag slots
  // marked data-twin. Built in idle time after she is ready, so a gag never waits on a shader compile.
  type Twin = { r: import('three').WebGLRenderer; c: HTMLCanvasElement; root: import('three').Object3D; life: ReturnType<typeof createLife>; ready: boolean; at: HTMLElement | null; key: string; last: number }
  let twin: Twin | null = null
  const twinSlot = () => {
    for (const el of slots().values()) if (el.hasAttribute('data-twin') && !el.hasAttribute('data-away')) return el
    return null
  }
  const buildTwin = async () => {
    if (twin || disposed) return
    const { clone } = await import('three/examples/jsm/utils/SkeletonUtils.js')
    if (disposed) return
    const c = document.createElement('canvas')
    c.id = 'mascot3d-twin'
    c.setAttribute('aria-hidden', 'true')
    let r: import('three').WebGLRenderer
    try {
      r = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, failIfMajorPerformanceCaveat: true })
    } catch {
      return // no second context: the gag just skips
    }
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    r.setClearColor(0x000000, 0)
    r.shadowMap.enabled = true
    r.shadowMap.type = THREE.BasicShadowMap
    const troot = clone(root)
    troot.visible = false
    scene.add(troot)
    const t: Twin = { r, c, root: troot, life: createLife(troot, { reduced }), ready: false, at: null, key: '', last: 0 }
    twin = t
    t.life.setPose(getTwinPose())
    cleanups.push(onTwinPose((p) => { t.life.setPose(p); wake() }))
    cleanups.push(() => {
      t.c.remove()
      scene.remove(troot)
      r.dispose()
      r.forceContextLoss()
    })
    // compile collects materials synchronously: show only the twin for that call, then hand her back at once
    root.visible = false
    troot.visible = true
    const p = r.compileAsync(scene, camera)
    root.visible = true
    troot.visible = false
    await p
    if (disposed) return
    for (const tex of uploaded) r.initTexture(tex)
    // warm render, off screen: the first real draw (shadow map, uniforms, skinning buffers) would otherwise freeze the page for a second when the first gag opens
    try {
      troot.visible = true
      root.visible = false
      r.setSize(64, 64, false)
      r.render(scene, camera)
    } catch {
      /* warm-up is best effort: the twin must still become ready */
    } finally {
      root.visible = true
      troot.visible = false
    }
    t.ready = true
    wake()
  }
  /** Draws the twin into her gag slot; true while she is out (so the frame loop keeps running). */
  const drawTwin = (): boolean => {
    const t = twin
    const el = twinSlot()
    if (!t || !t.ready || !el || blocked()) {
      if (t?.at) {
        t.at.classList.remove('has-3d')
        t.c.remove()
        t.at = null
      }
      return false
    }
    const body = bodyOf(el)
    const fw = body.offsetWidth
    const fh = body.offsetHeight
    if (fw <= 0 || fh <= 0) return true
    let arrived = false
    if (t.at !== el) {
      t.at?.classList.remove('has-3d')
      el.appendChild(t.c)
      el.classList.add('has-3d')
      t.at = el
      t.key = ''
      t.last = performance.now()
      arrived = true
    }
    const k = 1 + 2 * BLEED
    const cw = Math.round(fw * k)
    const ch = Math.round(fh * k)
    const key = `${cw}|${ch}`
    if (key !== t.key) {
      t.key = key
      t.r.setSize(cw, ch, false)
      t.c.style.left = `${body.offsetLeft - fw * BLEED}px`
      t.c.style.top = `${body.offsetTop - fh * BLEED}px`
      t.c.style.width = `${cw}px`
      t.c.style.height = `${ch}px`
    }
    const now = performance.now()
    t.life.update((now - t.last) / 1000, pointer)
    t.last = now
    frameShot(el.dataset.shot, k)
    camera.aspect = cw / ch
    camera.updateProjectionMatrix()
    root.visible = false
    t.root.visible = true
    t.r.render(scene, camera)
    root.visible = true
    t.root.visible = false
    if (arrived) el.dispatchEvent(new Event('mascot:landed'))
    return true
  }
  const twinMo = new MutationObserver(wake) // a gag slot opening (data-away removed) must wake a parked stage
  const observeTwins = () => {
    twinMo.disconnect()
    slots().forEach((el) => el.hasAttribute('data-twin') && twinMo.observe(el, { attributes: true, attributeFilter: ['data-away'] }))
  }
  observeTwins()
  cleanups.push(() => twinMo.disconnect())
  const ric = window.requestIdleCallback as typeof window.requestIdleCallback | undefined
  const idleBuild = ric ? ric(() => void buildTwin(), { timeout: 8000 }) : window.setTimeout(() => void buildTwin(), 3000)
  cleanups.push(() => (ric ? window.cancelIdleCallback(idleBuild) : clearTimeout(idleBuild)))

  const frame = () => {
    raf = 0
    if (disposed) return
    if (blocked()) {
      cancelTravel()
      canvas.style.opacity = '0'
      setShown(null)
      drawTwin()
      gone = seen = null
      return // woken by visibilitychange / body class / IO
    }
    canvas.classList.toggle('intro', intro())
    // Marks the intro's hand-off: until she lands in her first post-intro slot, the hero gag lets the stage's travel do the fall.
    if (intro() && !reduced) canvas.dataset.arrive = ''
    const best = pick()
    const at = trav ? trav.target : shown
    if (best !== at) {
      if (!best) {
        // She is leaving. Keep the canvas opaque and remember where, so the next slot is reached by travel, not a fade.
        // Intro slots too: she stays up, opaque and empty, until the next slot (the loader's, then the hero's) calls her down.
        const tb = tbScreen()
        gone = reduced ? null : tb ? { box: tb, shot: tshot.to } : seen
        cancelTravel()
        setShown(null)
        if (reduced) canvas.style.opacity = '0'
        else if (gone) {
          // Park the empty canvas where she left, so its box never jumps across the page.
          const pk = gone.box
          canvas.style.left = `${Math.round(pk.left - pk.width * BLEED)}px`
          canvas.style.top = `${Math.round(pk.top - pk.height * BLEED)}px`
          canvas.style.width = `${Math.round(pk.width * (1 + 2 * BLEED))}px`
          canvas.style.height = `${Math.round(pk.height * (1 + 2 * BLEED))}px`
          sized = ''
        }
      } else if (reduced || (!shown && !trav && !gone)) {
        cancelTravel()
        gone = null
        setShown(best)
        canvas.style.opacity = '1'
      } else {
        let sr: DOMRect | null = shown ? bodyOf(shown).getBoundingClientRect() : null
        // a detached slot (re-render, HMR) measures as an all-zero rect: use where she was last drawn instead
        const dead = !!shown && (!shown.isConnected || !sr || sr.width <= 0 || sr.height <= 0)
        if (dead) sr = seen ? seen.box : null
        // fresh out of the intro she drops in from straight above the hero slot, not up from the loader or below the screen
        const drop = canvas.dataset.arrive !== undefined && !best.hasAttribute('data-intro')
        const tb = tbScreen()
        const from = drop ? null : tb ?? sr
        const fromShot = trav ? tshot.to : dead ? seen?.shot ?? gone?.shot : shown ? shown.dataset.shot : gone?.shot
        const near = drop ? new DOMRect(bodyOf(best).getBoundingClientRect().left + bodyOf(best).getBoundingClientRect().width / 2, -1, 0, 0) : gone ? gone.box : null
        // mid-flight the framing is a blend; restart from whichever end is nearer
        const fs = trav && tshot.t < 0.5 ? tshot.from : fromShot
        cancelTravel()
        gone = null
        beginTravel(best, from, fs, near)
      }
    }
    renderer.setScissorTest(false)
    renderer.clear()
    if (!shown && !trav) {
      if (drawTwin()) raf = requestAnimationFrame(frame)
      return // nothing else to draw: the canvas stays cleared until a slot or a wake-up
    }
    if (trav && tl) {
      // Travelling: her own box (slot-local, or screen on the fixed layer), camera blended between the two shots.
      const now = performance.now()
      life.update((now - last) / 1000, pointer)
      last = now
      const tb = tl
      if (tb.width > 0 && tb.height > 0) {
        const k = 1 + 2 * BLEED
        const cw = Math.round(tb.width * k)
        const ch = Math.round(tb.height * k)
        fit(cw, ch, Math.round(tb.left - tb.width * BLEED), Math.round(tb.top - tb.height * BLEED))
        frameShot(tshot.from, k, tshot.to, tshot.t)
        camera.aspect = cw / ch
        camera.updateProjectionMatrix()
        if (area(inter(toBox(toScreen(tb, trav.space)), { l: 0, t: 0, r: vw, b: vh })) > 0) {
          renderer.setViewport(0, 0, cw, ch)
          renderer.render(scene, camera)
        }
      }
    } else if (shown) {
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
        seen = { box: new DOMRect(full.l, full.t, full.r - full.l, full.b - full.t), shot: shown.dataset.shot }
        if (hosted) {
          const k = 1 + 2 * BLEED
          const cw = Math.round(fw * k)
          const ch = Math.round(fh * k)
          const ox = body === shown ? 0 : body.offsetLeft
          const oy = body === shown ? 0 : body.offsetTop
          fit(cw, ch, ox - fw * BLEED, oy - fh * BLEED)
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
    drawTwin()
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
    observeTwins()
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
    cancelTravel()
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
