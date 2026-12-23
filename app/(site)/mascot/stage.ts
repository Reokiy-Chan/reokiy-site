import { MASCOT_GLB, MASCOT_OUTFIT, MASCOT_PHYS, mascotBase } from './config'
import { ALL_MODELS, FAMILY_OUTFITS, GIVEAWAY_MODELS } from './models'
import { setWarm } from './warm'
import { fetchArt } from '../lib/art'
import type { PbJson } from './hair'
import { LEVEL_NAME, QUALITY, Governor, pixelRatioFor, nativeCap, readForced, loadSaved, saveLevel, clearSaved, startLevel, clampLevel, type Level } from './quality'
import { onSlotsChange, slots } from './registry'
import { getLoad, setLoad } from './progress'
import { isSleeping, getClip, getFraming, onFraming, getPose, getTwinPose, onClip, onPose, onTwinPose, setPose, type Pose } from './director'
import { startSlots } from './clips'
import { direction, startBox, travel } from './travel'

const FOV = 20
const FIREFOX = typeof navigator !== 'undefined' && /Firefox\//.test(navigator.userAgent)
const FIT = 1.04 // a little air around head-to-feet
const FADE_MS = 100
// fraction of the slot size the canvas adds on each side: room for arms, hair and big poses, so the box edge never
// crops her mid-move. Keep the fade masks in base.css in sync.
const BLEED = 0.6
let bleed = () => BLEED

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

/**
 * Runs `each` over `items` in time-boxed batches (about 5 ms of main thread, then yield), so a pile of texture uploads or
 * similar sync GPU work never becomes one long frame (the gate animation would stutter). A hidden tab does not yield:
 * timers are throttled there and nothing is animating anyway.
 */
async function chunked<T>(items: Iterable<T>, each: (item: T) => void, budgetMs = 5): Promise<void> {
  let t0 = performance.now()
  for (const it of items) {
    each(it)
    if (!document.hidden && performance.now() - t0 > budgetMs) {
      await new Promise<void>((r) => setTimeout(r, 0))
      t0 = performance.now()
    }
  }
}

/**
 * Resolves once the GPU has run everything queued so far, without blocking the main thread (fence + timer poll).
 * Firefox has no KHR_parallel_shader_compile: the first synchronous call after a pile of linkProgram calls (a link-status or
 * uniform lookup, even a tiny bufferData) blocks until the GPU process has compiled all of them, measured at 1-6 s with the
 * page frozen. Waiting on a fence first moves that wait off the main thread.
 */
function gpuIdle(r: import('three').WebGLRenderer): Promise<void> {
  const gl = r.getContext() as WebGL2RenderingContext
  const s = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
  if (!s) return Promise.resolve()
  gl.flush()
  const t0 = performance.now()
  return new Promise<void>((res) => {
    const poll = () => {
      if (document.hidden || performance.now() - t0 > 20000 || gl.getSyncParameter(s, gl.SYNC_STATUS) === gl.SIGNALED) {
        gl.deleteSync(s)
        res()
      } else setTimeout(poll, 6)
    }
    poll()
  })
}

/** `n` animation frames (50 ms in a hidden tab, where rAF does not run): lets the compositor in between background GPU work. */
const frames = (n: number) =>
  new Promise<void>((res) => {
    if (document.hidden) return void setTimeout(res, 50)
    const f = () => (--n <= 0 ? res() : requestAnimationFrame(f))
    requestAnimationFrame(f)
  })

type Progs = { getUniforms: () => unknown; getAttributes: () => unknown }
const tick = () => new Promise<void>((r) => setTimeout(r, 0))
/** Content key of a texture file (SHA-1 of its bytes): outfits of one base share most files under the same content, so one GPU copy serves all. */
async function digest(b: Blob): Promise<string | undefined> {
  try {
    const h = await crypto.subtle.digest('SHA-1', await b.arrayBuffer())
    return Array.from(new Uint8Array(h), (x) => x.toString(16).padStart(2, '0')).join('')
  } catch {
    return undefined
  }
}
/** Rough GPU bytes of a texture once uploaded: RGBA8 plus its mip chain. */
const texBytes = (t: import('three').Texture) => {
  const im = t.source.data as { width?: number; height?: number } | null
  return im?.width && im?.height ? im.width * im.height * 4 * (4 / 3) : 0
}
/**
 * Draws `root` one mesh at a time into a 64 px buffer, each on its own task. compile() never sees the programs of the shadow
 * pass (default depth materials per skinning/morph variant), the skeleton textures or the geometry buffers: they would all be
 * created inside the first real frame. One mesh per task keeps every stall to a single program link.
 */
async function warmDraw(r: import('three').WebGLRenderer, scene: import('three').Scene, camera: import('three').Camera, root: import('three').Object3D, stop: () => boolean, swap?: (on: boolean) => void, pace?: () => Promise<void>) {
  const meshes: import('three').Object3D[] = []
  root.traverse((o) => { if ((o as import('three').Mesh).isMesh) meshes.push(o) })
  const was = meshes.map((m) => m.visible)
  meshes.forEach((m) => (m.visible = false))
  try {
    r.setSize(64, 64, false)
    for (const m of meshes) {
      if (stop()) break
      m.visible = true
      swap?.(true)
      try { r.render(scene, camera) } catch { /* best effort */ }
      swap?.(false)
      m.visible = false
      await gpuIdle(r) // the next mesh's uploads and links never queue behind this one's on the main thread
      if (pace) await pace()
    }
    r.clear()
  } finally {
    meshes.forEach((m, i) => (m.visible = was[i]))
  }
}

/** Forces each linked program's lazy first-use setup (uniform and attribute lookup) in its own task, then the warm draw. */
async function warmPrograms(r: import('three').WebGLRenderer, scene: import('three').Scene, camera: import('three').Camera, root: import('three').Object3D, stop: () => boolean) {
  await chunked((r.info.programs ?? []) as unknown as Progs[], (p) => { p.getUniforms(); p.getAttributes() }, 1)
  await tick()
  await warmDraw(r, scene, camera, root, stop)
}

/**
 * compileAsync() on a whole tree does all the shader assembly and link calls in one synchronous burst (hundreds of ms).
 * One mesh per task keeps each burst small; programs shared between meshes are cache hits.
 */
async function compileChunked(r: import('three').WebGLRenderer, root: import('three').Object3D, camera: import('three').Camera, scene: import('three').Scene, pace?: () => Promise<void>) {
  const meshes: import('three').Object3D[] = []
  root.traverse((o) => { if ((o as import('three').Mesh).isMesh) meshes.push(o) })
  const pending: Promise<unknown>[] = []
  if (pace) {
    // Background (twin) build: one mesh at a time, the GPU drained and two frames shown in between. Firefox links on the one thread that
    // also composites, so a burst of links drops frames for seconds even though the page's own thread is free.
    for (const m of meshes) {
      pending.push(r.compileAsync(m, camera, scene))
      await gpuIdle(r)
      await pace()
    }
  } else await chunked(meshes, (m) => { pending.push(r.compileAsync(m, camera, scene)) }, 1)
  await Promise.all(pending)
  await gpuIdle(r) // every link finished: the uniform lookups that follow are instant instead of a multi-second freeze
}

/**
 * GLTFLoader and SkeletonUtils.clone give every skinned mesh its own Skeleton (a clone even splits a mesh from its outline hull):
 * each one recomputes its bone matrices and re-uploads its bone texture in every render call. Meshes with the very same bones and
 * inverse bind matrices share one Skeleton instead: same pixels, one update per render. (Merging the different skins of one model
 * is not possible: Unity bound them in different poses, measured up to 1.4 units apart.)
 */
function shareSkeletons(root: import('three').Object3D): void {
  const groups: import('three').Skeleton[] = []
  root.traverse((o) => {
    const m = o as import('three').SkinnedMesh
    if (!m.isSkinnedMesh || !m.skeleton) return
    const sk = m.skeleton
    const same = groups.find((g) => g === sk || (g.bones.length === sk.bones.length && g.bones.every((b, i) => b === sk.bones[i]) && g.boneInverses.every((x, i) => x.equals(sk.boneInverses[i]))))
    if (!same) return void groups.push(sk)
    if (same === sk) return
    sk.dispose()
    m.skeleton = same
  })
}

/**
 * Remembers every bone's rest transform (right after createLife, before any frame moved it) in userData, which clone() copies:
 * a clone taken mid-animation (the mini chibi) can then start from the rest pose instead of whatever pose she was in.
 */
function stashRest(r: import('three').Object3D) {
  const m: Record<string, number[]> = {}
  r.traverse((o) => { if ((o as import('three').Bone).isBone) m[o.name] = [...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()] })
  r.userData.rest = m
}

/** Restore a clone to the model's captured rest pose before creating its own animation state. */
function restoreRest(r: import('three').Object3D) {
  const rest = r.userData.rest as Record<string, number[]> | undefined
  if (rest) r.traverse((o) => {
    const v = rest[o.name]
    if (v && (o as import('three').Bone).isBone) {
      o.position.fromArray(v, 0)
      o.quaternion.fromArray(v, 3)
      o.scale.fromArray(v, 7)
    }
  })
  r.updateMatrixWorld(true)
}

/** The mini chibi in the #avatars sheet: its canvas box against the 64x84 capsule (.cb), and the chibi proportions. */
const MINI = { w: 170, h: 200, left: -53, top: -80, seat: 58, crown: -16 } // seat / crown: capsule px where her hips and the top of her head go
const CHIBI = { spine: 0.86, head: 2, leg: 0.72 } // effective scale of the torso, the head and the legs
const MINI_POSE: Record<string, Pose> = { sit: 'sitWave', lie: 'dozeCounter', fall: 'dropFall', peek: 'cheekyCover', run: 'runSkid', hang: 'hangNav' }

/** Resolves to a dispose function. Rejects if WebGL or the load fails. */
export async function startStage(canvas: HTMLCanvasElement, opts: { reduced: boolean; lite?: boolean }): Promise<() => void> {
  setLoad({ state: 'loading', pct: 0, reduced: opts.reduced })
  try {
    return await run(canvas, opts)
  } catch (e) {
    setLoad({ state: 'off' })
    throw e
  }
}

async function run(canvas: HTMLCanvasElement, opts: { reduced: boolean; lite?: boolean }): Promise<() => void> {
  // Read once: life captures the rest pose at creation, so a later preference change is ignored until reload.
  const { reduced } = opts
  // Lite (the admin console, which stays open for hours next to other work): no twin, the shadow map refreshed every 3rd frame,
  // and 10 fps while the window is not focused.
  const lite = !!opts.lite
  // Network first: mats.json (preloaded in the HTML) is read while the chunks below download, and its texture files are fetched
  // into the HTTP cache right away, so they no longer wait for three.js to load and the GLB to parse before they start.
  const base = mascotBase(MASCOT_OUTFIT).replace(/\/$/, '')
  const matsP = fetch(`${base}/mats.json`).then((r) => {
    if (!r.ok) throw new Error(`mats.json ${r.status}`)
    return r.json()
  })
  // physbones.json (hair physics from Unity) starts at the same time; null = fallback by bone names (see physmap.ts)
  const physP: Promise<unknown> = MASCOT_PHYS && !reduced ? fetch(`${base}/${MASCOT_PHYS}`).then((r) => (r.ok ? r.json() : null)).catch(() => null) : Promise.resolve(null)
  const texBlobs = new Map<string, Promise<Blob>>()
  matsP.then((m: unknown) => {
    JSON.stringify(m, (k, v) => {
      if (k === 'tex' && typeof v === 'string' && v && !texBlobs.has(v)) {
        const get = () => fetchArt(`${base}/${v}`).then((b) => new Blob([b]))
        const p = get().catch(get) // one retry
        p.catch(() => {})
        texBlobs.set(v, p)
      }
      return v
    })
  }, () => {})
  const [THREE, { GLTFLoader }, { MeshoptDecoder }, { applyLilMaterials, createLightRig, setPageLight }, { createLife }, { createHair, isPbJson }] = await Promise.all([
    import('three'),
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('three/examples/jsm/libs/meshopt_decoder.module.js'),
    import('./material'),
    import('./life'),
    import('./hair'),
  ])

  // failIfMajorPerformanceCaveat: software GL (SwiftShader/WARP) throws here, so those visitors keep the capsules.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, failIfMajorPerformanceCaveat: true }) // throws without WebGL
  renderer.setPixelRatio(Math.min(Math.max(window.devicePixelRatio || 1, 1.5), 2))
  renderer.setClearColor(0x000000, 0)
  renderer.autoClear = false
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.BasicShadowMap // the shader does its own PCSS
  // The per-program info-log / link-status read is a synchronous GPU round trip (40-200 ms each x 41 programs): dev only.
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== 'production'

  // Declared before anything can use them, so an early throw or a late observer callback never hits a TDZ.
  let disposed = false
  let raf = 0
  let wake: () => void = () => {}
  let wantModel = MASCOT_OUTFIT // the model the shown slot asks for (data-model); swapModel is set once the stage is ready
  let swapModel: (slug: string) => void = () => {}
  let rehost: (had: boolean) => void = () => {} // set once `shown` / `host` exist (framing can change before that)
  const cleanups: (() => void)[] = []
  // Another model drawn by the twin (a slot with data-twin AND data-model): a clone of the built model, its own life, drawn in the same context
  type ShotSet = Record<'full' | 'bust' | 'face' | 'legs' | 'glass', { vh: number; cy: number }>
  type TwinModel = { root: import('three').Object3D; life: ReturnType<typeof createLife>; hair: ReturnType<typeof createHair> | null; shots: ShotSet }
  type ModelSrc = { root: import('three').Object3D; hair: ReturnType<typeof createHair> | null; pj: PbJson | null; tex: import('three').Texture[]; release: () => void }
  let modelSrc: (slug: string) => Promise<ModelSrc | null> = async () => null // set once the model cache exists
  let twinFrame: (sh: ShotSet, shot: string | undefined, k: number) => void = () => {}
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

    // GLB counts for 50% of the progress, textures for the other 50%. Never goes backwards.
    let glbPct = 0
    let texPct = 0
    // Models built ahead of time in the background (the lite admin console skips them)
    // per site: the commissions page only shows the giveaway pair, the portfolio only the family's outfits (nothing else is ever asked for there)
    const onCommissions = location.pathname === '/c' || location.pathname.startsWith('/c/')
    const others = lite ? [] : (onCommissions ? GIVEAWAY_MODELS : ALL_MODELS.filter((m) => !GIVEAWAY_MODELS.includes(m))).filter((m) => m !== MASCOT_OUTFIT)
    const mainW = 50 // the bar is only her own files: the other outfits load after the reveal
    const report = () => {
      const next = Math.round(glbPct * mainW + texPct * mainW)
      if (next > cur) setLoad({ pct: (cur = Math.min(next, 99)) })
    }
    let cur = 0
    const loader = new GLTFLoader()
    loader.setMeshoptDecoder(MeshoptDecoder)
    const [gltf, mats] = await Promise.all([
      fetchArt(`${base}/${MASCOT_GLB}`, (f) => {
        glbPct = f
        report()
      }).then((b) => loader.parseAsync(b, `${base}/`)),
      matsP,
    ])
    let root = gltf.scene // swapped for another model by swapTo() below
    shareSkeletons(root)
    const mainRoot = root // the twin is always a clone of her own model, whatever is shown when it is built
    // textures shared between models by content (see digest): her own files are keyed too, so an outfit reusing one never uploads it again
    const sharedTex = new Map<string, import('three').Texture>()
    // keyed by file name now (no wait), re-keyed by content once the digests are in (before any other model is built)
    const mainKeyed: Promise<void> = Promise.all([...texBlobs].map(async ([u, bp]) => {
      const k = await bp.then(digest, () => undefined)
      for (const sg of ['true', 'false']) {
        const t = sharedTex.get(`main:${u}${sg}`)
        if (t && k) sharedTex.set(k + sg, t)
      }
    })).then(() => {})
    // The texture files are already downloading (started above): hand their decoded bitmaps to the loader through three's cache,
    // so each file is requested once and the request no longer starts only after the GLB is parsed.
    let prefetchFailed = false
    THREE.Cache.enabled = true
    for (const [u, blob] of texBlobs) {
      THREE.Cache.add(`${base}/${u}`, blob.then((b) => createImageBitmap(b, { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))
        .catch(() => { prefetchFailed = true; return createImageBitmap(new ImageData(1, 1)) }))
    }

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
      manager.onLoad = () => (failedTex || prefetchFailed ? reject(new Error('texture load failed')) : resolve())
      applyLilMaterials(root, mats, base, rig, { maxTextures: renderer.capabilities.maxTextures, manager, sticker: true, shared: sharedTex, texKey: (f) => `main:${f}` })
      if (!started) resolve()
    })
    // Shader programs don't depend on texture pixels: compile them (seconds for lil + PCSS) while the textures download.
    // Compiled with the scene's lights so the programs match the real render. No first-frame hitch.
    const cc = new THREE.PerspectiveCamera(FOV, 1, 0.1, 50)
    const compiled = compileChunked(renderer, root, cc, scene)
    await texReady
    THREE.Cache.clear()
    THREE.Cache.enabled = false
    await compiled // the GPU drained first: texture uploads would otherwise block behind the shader links
    // upload every texture now, before she is revealed, instead of on her first frame (spread over several frames, not one freeze)
    const uploaded = new Set<import('three').Texture>()
    root.traverse((o) => {
      const m = (o as import('three').Mesh).material
      for (const mat of Array.isArray(m) ? m : m ? [m] : []) {
        const u = (mat as import('three').ShaderMaterial).uniforms
        if (u) for (const k in u) { const v = u[k]?.value as import('three').Texture | null; if (v?.isTexture) uploaded.add(v) }
      }
    })
    await chunked(uploaded, (v) => renderer.initTexture(v), 4)
    await gpuIdle(renderer) // mipmap generation and uploads are queued, not done: drain them under the loader, not in her first frames
    if (disposed) throw new Error('disposed')
    scene.add(root)
    // inverted-hull outline meshes (made by applyLilMaterials): the quality levels 1 and 0 hide them
    const outlines: import('three').Object3D[] = []
    root.traverse((o) => { if (o.name.endsWith(':outline')) outlines.push(o) })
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
    let life = createLife(root, { reduced }) // once per load (per model)
    stashRest(root)
    life.setPose(getPose()) // a pose set before the stage was ready is not lost
    const offPose = onPose((p) => {
      life.setPose(p)
      wake()
    })
    cleanups.push(offPose)
    life.play(getClip())
    // Hair, ears and ribbons as spring bones. Reduced motion: no physics at all (static hair, as before).
    let hair: ReturnType<typeof createHair> | null = null
    let physJson: PbJson | null = null
    if (!reduced) {
      const pj = await physP
      if (pj && !isPbJson(pj)) console.warn('[mascot] physbones.json: unknown format, using fallback')
      physJson = pj && isPbJson(pj) ? pj : null
      hair = createHair(root, physJson, { scene })
      cleanups.push(() => hair?.dispose())
    }
    const mainHair = hair
    if (process.env.NODE_ENV !== 'production') {
      // dev: the studio can show its fake floor in the real page (a plane child of the mascot, so it follows her placement)
      let floorG: InstanceType<typeof THREE.Group> | null = null
      const setFloor = (y: number | null) => {
        if (y === null || y === undefined) {
          if (floorG) floorG.visible = false
          return
        }
        if (!floorG) {
          floorG = new THREE.Group()
          const pm = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshBasicMaterial({ color: 0x4fd8ff, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }))
          pm.rotation.x = -Math.PI / 2
          floorG.add(pm, new THREE.GridHelper(1.4, 14, 0x4fd8ff, 0x2a7f99))
          root.add(floorG)
        }
        floorG.visible = true
        floorG.position.y = y + 0.002
        wake()
      }
      const headV = new THREE.Vector3()
      const vpV = new THREE.Vector4()
      /** Her head in viewport px (null while the canvas is not on screen): lets page bubbles follow her wherever the framing put her. */
      const headPx = (): { x: number; y: number } | null => {
        const h = root.getObjectByName('Head')
        const r = canvas.getBoundingClientRect()
        if (!h || !r.width) return null
        h.getWorldPosition(headV).project(camera)
        renderer.getViewport(vpV) // the box she was last drawn in (a fixed canvas is shared: she only fills part of it)
        return { x: r.left + vpV.x + ((headV.x + 1) / 2) * vpV.z, y: r.top + r.height - vpV.y - vpV.w + ((1 - headV.y) / 2) * vpV.w }
      }
      ;(window as unknown as { __mascot?: unknown }).__mascot = { life, root, setFloor, headPx, get slot() { try { return (shown ?? trav?.target)?.id ?? '' } catch { return '' } }, get hair() { return hair }, stats: () => ({ hair: hair?.stats() ?? null }) } // also lets the studio step her animation offline
    }
    cleanups.push(onClip((c) => { life.play(c); wake() }))
    cleanups.push(startSlots())
    root.updateMatrixWorld(true)
    let box = new THREE.Box3().setFromObject(root)
    let modelH = box.max.y - box.min.y
    let top = box.max.y
    // Framing per slot (data-shot): full body, or a bust close-up that lets the slot crop her.
    const shotsFor = (bx: import('three').Box3) => {
      const mh = bx.max.y - bx.min.y
      return {
        full: { vh: mh * FIT, cy: (bx.max.y + bx.min.y) / 2 },
        bust: { vh: mh * 0.42, cy: bx.max.y - mh * 0.2 },
        face: { vh: mh * 0.22, cy: bx.max.y - mh * 0.1 },
        legs: { vh: mh * 0.55, cy: bx.min.y + mh * 0.28 },
        glass: { vh: mh * 0.24, cy: bx.max.y - mh * 0.15 },
      }
    }
    const shotsOf = () => shotsFor(box)
    // a twin showing another model frames it by its own box (no smoothing state shared with hers)
    twinFrame = (sh, shot, k) => {
      const f = sh[shot as keyof typeof sh] ?? sh.full
      const d = (f.vh * k) / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2))
      camera.position.set(0, f.cy, d)
      camera.up.set(0, 1, 0)
      camera.lookAt(0, f.cy, 0)
    }
    const SHOTS = shotsOf() // filled in place when another model is swapped in (its height differs)
    // k widens the view so the slot box keeps its size inside a bled canvas; t blends from one shot to another
    // A pose's framing override (from /lab/anim slots) re-frames the static shot: other shot, zoom, shift, turn; eased so it never jumps.
    let fr = getFraming()
    // A shifted / zoomed / turned shot needs room: the canvas grows past the slot (and loses its edge fade) so she is never cut off
    // where the canvas ends, and `layer` puts her above or below the page UI instead of wherever her slot sits.
    const shifted = () => !!fr && !!(fr.dx || fr.dy || fr.yaw || (fr.zoom && fr.zoom > 1.01))
    // the +18 glass slot is already viewport-sized (twice as wide for the wave-peek): a moderate margin only. 1.9 made a 19000x5400 px canvas (WebGL resize warnings and a lag mid-travel)
    bleed = () => ((shown ?? trav?.target)?.id === 'gglass' || canvas.parentElement?.id === 'gglass' ? 0.5 : shifted() ? 1.4 : BLEED)
    const style = () => {
      canvas.style.zIndex = fr?.layer === 'over' ? '600' : fr?.layer === 'under' ? '-1' : '' // 600: above the page UI, the loader and the +18 gate (450)
      canvas.style.maskImage = canvas.style.webkitMaskImage = shifted() ? 'none' : ''
    }
    style()
    cleanups.push(onFraming((f) => {
      const had = fr?.layer === 'over' || fr?.layer === 'under'
      fr = f
      style()
      // a layer only means something on the page-wide fixed layer, and a slot's overflow would cut her off when she is moved out of it
      rehost(had)
      wake()
    }))
    // Changing clothes: she spins on the spot, the outfit is swapped the moment her back is to us, and she lands facing the front.
    // It starts once the new one is built (she waits in the old one), so it is always the same short turn.
    let spin: { t0: number; land: number } | null = null // land = when she turned her back in the new outfit, 0 = still spinning
    const SPIN_W = (Math.PI * 2) / 0.6 // rad/s
    const SPIN_BACK = 388 // ms until her back is to us (half a turn, with the pick-up below)
    const spinAt = (now: number) => {
      if (!spin) return 0
      if (spin.land) {
        const p = (now - spin.land) / 560
        if (p >= 1) { spin = null; return 0 }
        const q = p - 1
        return Math.PI * (2 + q * q * (2.1 * q + 1.1)) // a little past the front, and back
      }
      const t = (now - spin.t0) / 1000
      return Math.min(Math.PI, SPIN_W * (t - 0.09 * (1 - Math.exp(-t / 0.09)))) // picks up speed
    }
    let sm: { key: string; vh: number; cy: number; x: number; yaw: number } | null = null
    const headYawOf = (el: HTMLElement | null | undefined) => ((Number(el?.dataset.hyaw) || 0) * Math.PI) / 180
    const frameShot = (shot: string | undefined, k = 1, to?: string, t = 0) => {
      const f = SHOTS[shot as keyof typeof SHOTS] ?? SHOTS.full
      const g = to === undefined ? f : (SHOTS[to as keyof typeof SHOTS] ?? SHOTS.full)
      let vh = f.vh + (g.vh - f.vh) * t
      let cy = f.cy + (g.cy - f.cy) * t
      let x = 0
      let yaw = 0
      if (to === undefined) {
        const b = fr?.shot ? SHOTS[fr.shot] : f
        vh = b.vh / (fr?.zoom || 1)
        cy = b.cy - (fr?.dy ?? 0) * modelH // the camera moves the other way: + dy = she goes up, + dx = she goes right
        x = -(fr?.dx ?? 0) * modelH
        yaw = ((fr?.yaw ?? 0) * Math.PI) / 180
        try { yaw += ((Number((shown ?? trav?.target)?.dataset.uyaw) || 0) * Math.PI) / 180 } catch {} // data-uyaw: the visitor turns the model by dragging (Family sheet)
        const key = String(shot)
        if (sm && sm.key === key) {
          const a = typeof window !== 'undefined' && window.name === 'animlab' ? 1 : 0.14 // the studio preview follows the sliders exactly (no easing lag)
          vh = sm.vh + (vh - sm.vh) * a
          cy = sm.cy + (cy - sm.cy) * a
          x = sm.x + (x - sm.x) * a
          yaw = sm.yaw + (yaw - sm.yaw) * a
        }
        sm = { key, vh, cy, x, yaw }
        yaw += spinAt(performance.now())
      } else sm = null
      const d = (vh * k) / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2))
      camera.position.set(x + d * Math.sin(yaw), cy, d * Math.cos(yaw))
      // data-roll (degrees) on a slot: the view is turned around the lens axis, so she lies down (the footer's bed) without any clip of her lying
      let roll = 0
      try { roll = ((Number((shown ?? trav?.target)?.dataset.roll) || 0) * Math.PI) / 180 } catch {} // (the first frame runs before `shown` exists)
      camera.up.set(-Math.sin(roll), Math.cos(roll), 0)
      camera.lookAt(x, cy, 0)
    }
    frameShot('full')

    await compiled
    if (disposed) throw new Error('disposed')
    canvas.style.opacity = '0'
    // First-use work, one program per task: uniform/attribute introspection of every linked program, then a tiny off-screen
    // warm render (shadow map, skinning buffers). Without this all of it lands in her first real frame as one multi-second freeze.
    await warmPrograms(renderer, scene, camera, root, () => disposed)
    if (disposed) throw new Error('disposed')
    // 'ready' is announced further down, once every other model has been built too (prebuildAll)
    // Quality level state (applyQuality below; first applied after the warm draws, which need the full shadow pass to build their programs)
    let shadowEvery = 1 // the shadow map is redrawn every N-th frame
    let qcap = 0 // frame interval floor in ms (level 0), 0 = none
    let twinAllowed = true
    let twinHairOn = true
    let curLevel: Level = 4
    let gov: Governor | undefined
    let fc = 0
    let cost = 0 // moving average of one render call, ms
    let drew = false // this frame called draw()
    let msRender = 0
    // ---- the mini chibi of the open #avatars sheet: a clone of the model shown there (shared geometry, materials and textures,
    // so no load, no compile and no upload), head big and body small, drawn by HER renderer into a corner of her buffer and copied
    // to a small 2D canvas inside the capsule. One at a time, only while the sheet is open; dropped (its skeletons freed) when it closes.
    type Mini = { root: import('three').Object3D; life: ReturnType<typeof createLife>; el: HTMLElement; c: HTMLCanvasElement; ctx: CanvasRenderingContext2D; slug: string; cam: import('three').PerspectiveCamera; pose: Pose; last: number; poked: boolean; pokeEnd: number; n: number }
    let mini: Mini | null = null
    let miniAllowed = true
    let miniEvery = 2 // the mini is drawn every N-th main draw (quality level)
    let miniSmap: import('three').WebGLRenderTarget | null = null // the mini's own shadow map, kept between sheets (one allocation)
    let miniShadowN = 0
    cleanups.push(() => miniSmap?.dispose())
    // ---- warm draws of preloaded models (see warmModelDraw): one or a few meshes per drawn frame, into a corner of her buffer
    // that the same frame clears again, so shadow-pass programs, bone / morph textures and vertex buffers exist before she wears it
    type WarmJob = { root: import('three').Object3D; meshes: import('three').Mesh[]; i: number; done: () => void }
    const warmQ: WarmJob[] = []
    let shadowDirty = false
    let preloading = false // the loader is building the other models
    const warmCam = new THREE.PerspectiveCamera(FOV, 1, 0.1, 50)
    const miniVp = new THREE.Vector4()
    const miniSc = new THREE.Vector4()
    const dropMini = () => {
      const m = mini
      if (!m) return
      mini = null
      m.el.classList.remove('has-3d')
      m.c.remove()
      m.root.traverse((o) => (o as import('three').SkinnedMesh).skeleton?.dispose()) // its own bone textures; geometry and materials are the model's
    }
    cleanups.push(dropMini)
    /** Renders the mini (every other frame) and copies it out. She has her own shadow map, refreshed every 4th draw: the main one is never touched. */
    const drawMini = () => {
      const m = mini
      if (!m || ++m.n % miniEvery) return
      const pr = renderer.getPixelRatio()
      const bw = Math.round(MINI.w * pr)
      const bh = Math.round(MINI.h * pr)
      const gl = renderer.domElement
      if (gl.width < bw || gl.height < bh) return
      if (m.c.width !== bw || m.c.height !== bh) {
        m.c.width = bw
        m.c.height = bh
      }
      const now = performance.now()
      const dt = (now - m.last) / 1000
      m.last = now
      // poke: she gets booped back, then goes back to her habit
      const poked = m.el.classList.contains('poke')
      if (poked && !m.poked) {
        m.life.setPose('boopBack')
        m.pokeEnd = now + 650
      }
      m.poked = poked
      if (m.pokeEnd && now > m.pokeEnd) {
        m.pokeEnd = 0
        m.life.setPose(m.pose)
      }
      m.life.update(dt, null)
      renderer.getViewport(miniVp)
      renderer.getScissor(miniSc)
      const st = renderer.getScissorTest()
      renderer.setViewport(0, 0, MINI.w, MINI.h)
      renderer.setScissor(0, 0, MINI.w, MINI.h)
      renderer.setScissorTest(true)
      renderer.clear()
      // only in the scene graph for its own render: a hidden object still costs a matrix update in every other render
      root.visible = false
      scene.add(m.root)
      m.root.visible = true
      const sh = rig.shadow.shadow
      const mainMap = sh.map
      if (miniSmap && miniSmap.width !== sh.mapSize.x) { miniSmap.dispose(); miniSmap = null }
      sh.map = miniSmap // null the first time: three makes one at the shadow pass
      renderer.shadowMap.autoUpdate = false
      renderer.shadowMap.needsUpdate = !miniSmap || ++miniShadowN % 4 === 0
      renderer.render(scene, m.cam)
      miniSmap = sh.map
      sh.map = mainMap
      renderer.shadowMap.needsUpdate = false
      scene.remove(m.root)
      root.visible = true
      m.root.visible = false
      m.ctx.clearRect(0, 0, bw, bh)
      m.ctx.drawImage(gl, 0, gl.height - bh, bw, bh, 0, 0, bw, bh) // same task as the render: the buffer is still there
      renderer.clear() // the scissor is still on: only her corner
      renderer.setViewport(miniVp)
      renderer.setScissor(miniSc)
      renderer.setScissorTest(st)
    }
    /** Warms the head of warmQ: meshes one by one (at least one, then up to ~4 ms) into an 8 px corner, cleared again right away. */
    const warmStep = () => {
      const j = warmQ[0]
      if (!j) return
      // a model nobody asked for yet waits for the scroll to end (its uploads and links are the hitch)
      if (j.root.userData.slug !== wantModel && performance.now() - lastScroll < 300) return
      const t0 = performance.now()
      renderer.getViewport(miniVp)
      renderer.getScissor(miniSc)
      const st = renderer.getScissorTest()
      const auto = renderer.shadowMap.autoUpdate
      renderer.setViewport(0, 0, 8, 8)
      renderer.setScissor(0, 0, 8, 8)
      renderer.setScissorTest(true)
      const mainVis = root.visible
      root.visible = false
      scene.add(j.root)
      const was = j.meshes.map((m) => m.visible)
      j.meshes.forEach((m) => (m.visible = false))
      try {
        do {
          const m = j.meshes[j.i++]
          const fcl = m.frustumCulled
          m.visible = true
          m.frustumCulled = false // drawn whatever the camera: the point is creating its GPU state, not the picture
          renderer.shadowMap.autoUpdate = false
          renderer.shadowMap.needsUpdate = true // the shadow pass builds its depth programs too
          try { renderer.render(scene, warmCam) } catch { /* best effort */ }
          m.visible = false
          m.frustumCulled = fcl
        } while (j.i < j.meshes.length && performance.now() - t0 < 4)
      } finally {
        j.meshes.forEach((m, i) => (m.visible = was[i]))
        scene.remove(j.root)
        root.visible = mainVis
        renderer.shadowMap.needsUpdate = false
        renderer.shadowMap.autoUpdate = auto
        renderer.clear()
        renderer.setViewport(miniVp)
        renderer.setScissor(miniSc)
        renderer.setScissorTest(st)
        shadowDirty = true // her shadow map now holds the warmed mesh: redraw it in this frame's render
      }
      if (j.i >= j.meshes.length) {
        warmQ.shift()
        j.done()
      }
    }
    const draw = () => {
      const t0 = performance.now()
      const tw = performance.now()
      warmStep()
      const warmMs = performance.now() - tw
      drawMini()
      if (shadowEvery > 1) {
        renderer.shadowMap.autoUpdate = false
        if (fc++ % shadowEvery === 0 || shadowDirty) renderer.shadowMap.needsUpdate = true
      } else renderer.shadowMap.autoUpdate = true
      shadowDirty = false
      renderer.render(scene, camera)
      msRender = performance.now() - t0 - warmMs // preloading is not her frame cost: the governor must not drop quality for it
      drew = true
      cost += (msRender - cost) * 0.1
    }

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
  let basePr = renderer.getPixelRatio()
  /** Scale a transformed ancestor (a section's scaled scene) applies to the hosted canvas: the buffer is sized in layout px, so it is multiplied by this or she looks upscaled and blurry. */
  let hostPs = 1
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
    const sk = `${cw}|${ch}|${hostPs}`
    if (sk !== bufKey) {
      bufKey = sk
      // never more than ~2.2 M buffer pixels: a close-up filling the screen at 1.5-2x supersampling froze the page (GPU overload)
      const px = Math.max(1, cw * ch)
      // the floor is the screen's own ratio (up to 1.5), not 1: a big slot on a 125-150 % screen was drawn at 1x and stretched (pixelated)
      // when the pixel budget cuts the supersampling short (a big canvas on a 1x screen got 1.16x), a fractional ratio is the worst of both:
      // the browser resamples the buffer with a bilinear filter and the edges crawl and shimmer. Below the wanted ratio, draw 1:1 (MSAA does the smoothing).
      const want = Math.min(basePr, Math.sqrt((curLevel === 4 ? 3.7e6 : 2.2e6) / px))
      const nat = Math.min(basePr, window.devicePixelRatio || 1, nativeCap(curLevel))
      let eff = want >= Math.min(basePr, 1.5) - 1e-6 ? Math.max(want, nat) : nat
      eff *= hostPs
      if (px * eff * eff > 8e6) eff = Math.max(0.3, Math.sqrt(8e6 / px)) // hard ceiling: a giant canvas never allocates a giant buffer
      if (renderer.getPixelRatio() !== eff) renderer.setPixelRatio(eff)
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
  // IntersectionObserver already knows (clipping ancestors included) which slots touch the viewport: skip the per-frame
  // getBoundingClientRect walk for the rest. A slot the observer has not reported yet is measured as before.
  const known = new WeakSet<HTMLElement>()
  const inView = new WeakSet<HTMLElement>()
  const byBody = new WeakMap<Element, HTMLElement>()
  const offscreen = (el: HTMLElement) => known.has(el) && !inView.has(el)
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
        if (offscreen(el)) continue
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
      if (offscreen(el)) continue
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
  rehost = (had) => {
    const has = fr?.layer === 'over' || fr?.layer === 'under'
    if (shown && !trav && has !== had) host((!has || shown.hasAttribute('data-host')) && !shown.hasAttribute('data-intro') ? shown : null)
  }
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

  const arriving = (el: HTMLElement) => { try { return el.getAnimations().some((a) => a.playState === 'running' && a.currentTime !== null && Number(a.currentTime) < 1300) } catch { return false } }
  const setShown = (el: HTMLElement | null) => {
    shown?.classList.remove('has-3d')
    shown = el
    shown?.classList.add('has-3d')
    // Intro slots sit in the gate and loader stacking contexts (clip-path, z-index): she stays on the fixed layer for them.
    // data-host: the slot keeps her even for an over/under pose (she rides the page's compositor scroll instead of lagging a frame behind it on the fixed layer)
    host(el && !el.hasAttribute('data-intro') && (el.hasAttribute('data-host') || (fr?.layer !== 'over' && fr?.layer !== 'under')) ? el : null)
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
  const blocked = () => document.hidden || isSleeping()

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
    // into an intro slot (the loader) she falls in from straight above it, not diagonally from wherever the gate's launch left her
    const tb = bodyOf(target).getBoundingClientRect()
    const start = toLocal(startBox(target.hasAttribute('data-intro') ? new DOMRect(tb.left, -tb.height - 24, tb.width, tb.height) : from, tb, near), space)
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
  type Twin = { r: import('three').WebGLRenderer; c: HTMLCanvasElement; root: import('three').Object3D; life: ReturnType<typeof createLife>; hair: ReturnType<typeof createHair> | null; shots: ShotSet; ready: boolean; at: HTMLElement | null; key: string; last: number; models: Map<string, TwinModel>; making: Set<string> }
  let twin: Twin | null = null
  let twinMs = 0
  // one twin canvas serves every gag/collab slot, so it goes where the eyes are: the twin slot with the most visible area wins
  // (the first one on the page always winning left every later slot, like the avatar at the end of /c's process, without a model)
  const twinSlot = () => {
    // the profile menu's hang is a popup over everything: while it is open it always gets the twin (the bigger idle-knock slot stole her and the hang pose played in the wrong place)
    const pf = document.getElementById('pfhang')
    if (pf && pf.hasAttribute('data-twin') && !pf.hasAttribute('data-away')) return pf
    let best: HTMLElement | null = null, first: HTMLElement | null = null, bestA = 0
    for (const el of slots().values()) {
      if (!el.hasAttribute('data-twin') || el.hasAttribute('data-away')) continue
      first ??= el
      if (offscreen(el)) continue
      const a = area(visible(el).vis)
      if (a > bestA) { best = el; bestA = a }
    }
    return best ?? first
  }
  // Firefox: between twin build steps, two frames, and no step while she is being scrolled past (the GPU is busy linking otherwise)
  const twinPace = async () => {
    await frames(2)
    // also not while the capsule machine is on screen (Portfolio sets data-off on sections that are not)
    const busy = () => performance.now() - lastScroll < 700 || document.getElementById('raffles')?.hasAttribute('data-off') === false
    while (!disposed && busy()) await frames(6)
  }
  const buildTwin = async () => {
    if (twin || disposed) return
    if (!twinAllowed) {
      twinTimer = window.setTimeout(scheduleTwin, 5000) // quality too low for a second renderer: ask again later
      return
    }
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
    r.setPixelRatio(pixelRatioFor(curLevel, window.devicePixelRatio || 1))
    r.setClearColor(0x000000, 0)
    r.shadowMap.enabled = true
    r.shadowMap.type = THREE.BasicShadowMap
    r.debug.checkShaderErrors = process.env.NODE_ENV !== 'production'
    const troot = clone(mainRoot) // her own model: `uploaded` below is its texture set
    shareSkeletons(troot)
    restoreRest(troot)
    troot.visible = false // in the scene graph only around its own renders (a hidden object still costs a matrix update per render)
    const t: Twin = { r, c, root: troot, life: createLife(troot, { reduced }), hair: null, shots: shotsFor(new THREE.Box3().setFromObject(troot)), ready: false, at: null, key: '', last: 0, models: new Map(), making: new Set() }
    twin = t
    if (!reduced) {
      t.hair = createHair(troot, physJson, {})
      t.hair.setTune(hair?.getTune() ?? {})
      t.hair.setEnabled(twinHairOn)
    }
    t.life.setPose(getTwinPose())
    cleanups.push(onTwinPose((p) => { t.life.setPose(p); wake() }))
    cleanups.push(() => {
      t.hair?.dispose()
      t.c.remove()
      r.dispose()
      r.forceContextLoss()
    })
    await compileChunked(r, troot, camera, scene, FIREFOX ? twinPace : undefined)
    if (disposed) return
    await chunked((r.info.programs ?? []) as unknown as Progs[], (pr) => { pr.getUniforms(); pr.getAttributes() }, 1)
    if (disposed) return
    await chunked(uploaded, (tex) => r.initTexture(tex), 4)
    await gpuIdle(r)
    if (disposed) return
    await tick()
    if (disposed) return
    // warm draw, off screen, one mesh per task (see warmDraw): the first real draw would otherwise freeze the page when the first gag opens
    // her own frames keep running between those tasks: only the render call itself sees the twin instead of her
    const rootVis = () => root.visible
    let keep = true
    await warmDraw(r, scene, camera, troot, () => disposed, (on) => {
      if (on) { keep = rootVis(); scene.add(troot) } else scene.remove(troot)
      root.visible = on ? false : keep
      troot.visible = on
    }, FIREFOX ? twinPace : undefined)
    troot.visible = false
    if (disposed) return
    troot.traverse((o) => { if (o.name.endsWith(':outline')) { outlines.push(o); o.visible = QUALITY[curLevel].outline } })
    t.ready = true
    wake()
    // another model's twin slots already on the page (/c): built now, under the loader, so the scene never waits on a shader compile
    for (const slug of new Set([...slots().values()].filter((e) => e.hasAttribute('data-twin') && e.dataset.model && e.dataset.model !== MASCOT_OUTFIT).map((e) => e.dataset.model as string))) await prepTwinModel(slug)
    // (the decoded copies stay while a twin slot names a model: another one may be picked later and shares them)
    if (!document.querySelector('[data-twin][data-model]')) twinFree.splice(0).forEach((f) => f()) // the twin context has its own copy of those textures now
  }
  /** Builds the twin's copy of another published model (compile + texture upload + warm draw in the twin's own context). Once per slug. */
  const twinFree: (() => void)[] = []
  const prepTwinModel = async (slug: string): Promise<void> => {
    const t = twin
    if (!t || !t.ready || t.models.has(slug) || t.making.has(slug) || disposed) return
    t.making.add(slug)
    try {
      const src = await modelSrc(slug)
      if (!src || disposed) return
      // its decoded textures must still be alive (they are only kept for models a twin slot asked for before they were built)
      if (src.tex.some((x) => { const d = x.source.data as ImageBitmap | null; return !d || (d.width === 0 && d.height === 0) })) return
      const { clone } = await import('three/examples/jsm/utils/SkeletonUtils.js')
      if (disposed) return
      const troot = clone(src.root)
      shareSkeletons(troot)
      // back to the rest pose captured at load (the source may be mid-animation); then its own life
      restoreRest(troot)
      troot.visible = false
      troot.updateMatrixWorld(true)
      const shots = shotsFor(new THREE.Box3().setFromObject(troot))
      const life = createLife(troot, { reduced })
      life.setPose('idle')
      const hair = !reduced ? createHair(troot, src.pj, {}) : null
      hair?.setEnabled(twinHairOn)
      const r = t.r
      await compileChunked(r, troot, camera, scene, FIREFOX ? twinPace : undefined)
      if (disposed) return
      await chunked((r.info.programs ?? []) as unknown as Progs[], (pr) => { pr.getUniforms(); pr.getAttributes() }, 1)
      await chunked(src.tex, (x) => r.initTexture(x), 4)
      await gpuIdle(r)
      if (disposed) return
      await tick()
      const rootVis = () => root.visible
      let keep = true
      await warmDraw(r, scene, camera, troot, () => disposed, (on) => {
        if (on) { keep = rootVis(); scene.add(troot) } else scene.remove(troot)
        root.visible = on ? false : keep
        troot.visible = on
      }, FIREFOX ? twinPace : undefined)
      troot.visible = false
      if (disposed) return
      troot.traverse((o) => { if (o.name.endsWith(':outline')) { outlines.push(o); o.visible = QUALITY[curLevel].outline } })
      t.models.set(slug, { root: troot, life, hair, shots })
      twinFree.push(src.release) // freed once every twin model is up (they may share a texture)
    } catch (e) {
      console.warn(`[mascot] twin model "${slug}" failed`, e)
    } finally {
      t.making.delete(slug)
      wake()
    }
  }
  /** Draws the twin into her gag slot; true while she is out (so the frame loop keeps running). */
  const drawTwin = (): boolean => {
    const t = twin
    const el = twinSlot()
    // a slot with data-model asks the twin for another model (a collab beside her): the twin's copy, built on first ask
    const slug = el?.dataset.model && el.dataset.model !== MASCOT_OUTFIT ? el.dataset.model : null
    const tm = slug && t ? t.models.get(slug) ?? null : null
    if (slug && t?.ready && !tm) void prepTwinModel(slug)
    // not in view: nothing to draw (the frame loop may park; the observer wakes it on the way back)
    if (t && el && slug && tm && offscreen(el)) return false
    if (!t || !t.ready || !el || blocked() || !twinAllowed || (slug && !tm)) {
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
      t.hair?.reset() // she lands in her gag slot: the hair starts at rest, not with whatever it did while parked
    }
    const k = 1 + 2 * BLEED
    const cw = Math.round(fw * k)
    const ch = Math.round(fh * k)
    const key = `${cw}|${ch}`
    if (key !== t.key) {
      t.key = key
      // same buffer cap as hers (fit): a face close-up canvas at 1.5-2x supersampling is millions of pixels of PCSS for a gag
      const pr = pixelRatioFor(curLevel, window.devicePixelRatio || 1)
      const eff = Math.max(Math.min(pr, Math.sqrt(2.2e6 / Math.max(1, cw * ch))), Math.min(pr, window.devicePixelRatio || 1, nativeCap(curLevel)))
      if (t.r.getPixelRatio() !== eff) t.r.setPixelRatio(eff)
      t.r.setSize(cw, ch, false)
      t.c.style.left = `${body.offsetLeft - fw * BLEED}px`
      t.c.style.top = `${body.offsetTop - fh * BLEED}px`
      t.c.style.width = `${cw}px`
      t.c.style.height = `${ch}px`
    }
    const now = performance.now()
    const dtTwin = Math.min(0.1, (now - t.last) / 1000)
    const tr = tm?.root ?? t.root
    const life = tm?.life ?? t.life
    const hr = tm ? tm.hair : t.hair
    life.update(dtTwin, pointer)
    hr?.update(dtTwin)
    t.last = now
    twinFrame(tm?.shots ?? t.shots, el.dataset.shot, k)
    if (el.id === 'pfhang' && getTwinPose() === 'hangNav') {
      // The midpoint of her hands stays attached to the handle at the top of the slot as she sways.
      const left = humanBone(tr, 'LeftMiddleProximal') ?? humanBone(tr, 'LeftHand')
      const right = humanBone(tr, 'RightMiddleProximal') ?? humanBone(tr, 'RightHand')
      if (left && right) {
        const hands = left.getWorldPosition(new THREE.Vector3()).add(right.getWorldPosition(new THREE.Vector3())).multiplyScalar(0.5)
        const d = camera.position.z
        const cy = hands.y - (d - hands.z) * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) / k
        camera.position.set(hands.x, cy, d)
        camera.lookAt(hands.x, cy, 0)
      }
    }
    camera.aspect = cw / ch
    camera.updateProjectionMatrix()
    const rv = root.visible
    root.visible = false
    scene.add(tr)
    tr.visible = true
    const t0 = performance.now()
    t.r.render(scene, camera)
    twinMs += (performance.now() - t0 - twinMs) * 0.05 // CPU side of the twin's draw call, smoothed (stats().twin.ms)
    scene.remove(tr)
    root.visible = rv
    tr.visible = false
    if (arrived) el.dispatchEvent(new Event('mascot:landed'))
    return true
  }
  // ---- mini chibi lifecycle (see drawMini) ----
  let miniSrc: () => { slug: string; root: import('three').Object3D; hair: ReturnType<typeof createHair> | null; top: number } | null = () => null
  let skelClone: ((o: import('three').Object3D) => import('three').Object3D) | null = null
  let skelLoading = false
  let miniWant: { el: HTMLElement; slug: string; since: number } | null = null
  const desktop = window.matchMedia('(min-width: 768px)')
  const humanBone = (r: import('three').Object3D, n: string) => {
    const node = (r.userData.humanoid as Record<string, string> | undefined)?.[n]
    return node ? r.getObjectByName(node) ?? r.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(node)) ?? null : null
  }
  const buildMini = (el: HTMLElement, slug: string, src: NonNullable<ReturnType<typeof miniSrc>>): Mini | null => {
    if (!skelClone) return null
    const r = skelClone(src.root)
    shareSkeletons(r)
    r.visible = false
    // no inverted-hull outlines at this size: half the draw calls of a mini frame for a line under a pixel wide
    r.traverse((o) => { if (o.name.endsWith(':outline')) o.visible = false })
    // back to the rest pose captured at load: the model is mid-animation right now
    restoreRest(r)
    const head = humanBone(r, 'Head')
    const hips = humanBone(r, 'Hips')
    if (!head || !hips) {
      r.traverse((o) => (o as import('three').SkinnedMesh).skeleton?.dispose())
      return null
    }
    const v = new THREE.Vector3()
    const crown0 = src.top - head.getWorldPosition(v).y // head bone to the top of her hair, at full size
    // chibi: torso a little smaller, head twice as big, short legs (bone scales carry the skinned meshes, hair and outlines along)
    const spine = humanBone(r, 'Spine')
    spine?.scale.multiplyScalar(CHIBI.spine)
    head.scale.multiplyScalar(CHIBI.head / (spine ? CHIBI.spine : 1))
    for (const s of ['LeftUpperLeg', 'RightUpperLeg']) humanBone(r, s)?.scale.multiplyScalar(CHIBI.leg)
    r.updateMatrixWorld(true)
    const hp = hips.getWorldPosition(new THREE.Vector3())
    const crownY = head.getWorldPosition(v).y + crown0 * CHIBI.head
    const life = createLife(r, { reduced }) // rest = the chibi pose above
    const pers = /\bp-(\w+)/.exec(el.className)?.[1] ?? 'sit'
    const pose = MINI_POSE[pers] ?? 'idle'
    life.setPose(pose)
    // framing: her hips on the capsule's seat line, the top of her head at its crown line (world units per CSS px from those two)
    const wpp = (crownY - hp.y) / (MINI.seat - MINI.crown)
    const cy = hp.y + (MINI.seat - MINI.top - MINI.h / 2) * wpp
    const cam = new THREE.PerspectiveCamera(FOV, MINI.w / MINI.h, 0.1, 50)
    const d = (MINI.h * wpp) / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    cam.position.set(hp.x, cy, d)
    cam.lookAt(hp.x, cy, 0)
    cam.updateMatrixWorld()
    const c = document.createElement('canvas')
    c.className = 'mini3d'
    c.setAttribute('aria-hidden', 'true')
    const ctx = c.getContext('2d')
    if (!ctx) {
      r.traverse((o) => (o as import('three').SkinnedMesh).skeleton?.dispose())
      return null
    }
    ;(el.querySelector('.cb') ?? el).appendChild(c)
    el.classList.add('has-3d')
    return { root: r, life, el, c, ctx, slug, cam, pose, last: performance.now(), poked: false, pokeEnd: 0, n: 0 }
  }
  /** Once a frame: builds the mini for the open sheet (after it has opened and her model is in), drops it when it is gone. */
  const syncMini = () => {
    const el = shown && !trav && shown.id.startsWith('fam-') ? document.querySelector<HTMLElement>('#avatars .chibi[data-mini]') : null
    const slug = el?.dataset.mini
    if (!el || !slug || !miniAllowed || reduced || !desktop.matches || el.offsetWidth === 0) {
      dropMini()
      miniWant = null
      return
    }
    if (mini && (mini.el !== el || mini.slug !== slug)) dropMini()
    if (mini) return
    const now = performance.now()
    if (!miniWant || miniWant.el !== el || miniWant.slug !== slug) miniWant = { el, slug, since: now }
    if (now - miniWant.since < 900) return // the sheet opens first
    if (!skelClone) {
      if (!skelLoading) {
        skelLoading = true
        void import('three/examples/jsm/utils/SkeletonUtils.js').then((m) => { skelClone = m.clone; wake() }, () => {})
      }
      return
    }
    const src = miniSrc()
    if (!src || src.slug !== slug) return // her model for this outfit is still being built
    mini = buildMini(el, slug, src)
    if (!mini) miniWant = { el, slug, since: Infinity } // no humanoid map: keep the capsule
  }
  const twinMo = new MutationObserver(wake) // a gag slot opening (data-away removed) must wake a parked stage
  const observeTwins = () => {
    twinMo.disconnect()
    slots().forEach((el) => el.hasAttribute('data-twin') && twinMo.observe(el, { attributes: true, attributeFilter: ['data-away'] }))
  }
  observeTwins()
  cleanups.push(() => twinMo.disconnect())
  // The twin costs a second WebGL context, a shader compile and a warm render: never while the age gate or the loader is up
  // (the page is 'locked' then and the intro animations must stay smooth). Wait for the unlock, then for an idle moment.
  const ric = window.requestIdleCallback as typeof window.requestIdleCallback | undefined
  let lastScroll = 0
  const onScroll = () => { lastScroll = performance.now() }
  window.addEventListener('scroll', onScroll, { passive: true })
  cleanups.push(() => window.removeEventListener('scroll', onScroll))
  let twinTimer = 0
  let twinIdle = 0
  const scheduleTwin = () => {
    if (disposed) return
    if (document.body.classList.contains('locked') || document.hidden) {
      twinTimer = window.setTimeout(scheduleTwin, 600)
      return
    }
    // Firefox: the second context's compile and uploads starve the GPU process for seconds (dropped frames even with the main
    // thread free), so it waits longer and for a moment without scrolling. Elsewhere it starts right after the reveal.
    twinTimer = window.setTimeout(() => {
      const go = () => void buildTwin()
      const quiet = () => {
        if (disposed) return
        if (FIREFOX && performance.now() - lastScroll < 1500) { twinTimer = window.setTimeout(quiet, 800); return }
        if (ric) twinIdle = ric(go, { timeout: 6000 })
        else go()
      }
      quiet()
    }, FIREFOX ? 9000 : 1200) // let the reveal after the loader finish first
  }
  if (!lite) scheduleTwin() // the console has no gag slots: no second context, compile or warm render
  cleanups.push(() => { clearTimeout(twinTimer); if (ric && twinIdle) window.cancelIdleCallback(twinIdle) })

  let lastDraw = 0
  let prevDrawAt = 0
  let emaHair = 0
  let emaRender = 0
  let emaWork = 0
  let prevTc: { x: number; y: number; at: number } | null = null // travel box centre of the previous frame (hair inertia)
  const inertia = new THREE.Vector3()
  // One loop, ever: anything that calls wake() while a frame runs (onPose during a flight, a quality change, a twin landing...)
  // used to queue a second rAF next to the frame's own, and every such call added one more render loop for good (the page then
  // drew her two, three, four times per vsync: the fps fell sheet after sheet while the governor, fed every loop, saw 150+ fps).
  // Every scheduling goes through `raf`, so a frame that was already requested is never requested twice.
  const schedule = () => { if (!raf && !disposed) raf = requestAnimationFrame(frame) }
  const frame = () => {
    raf = 0
    if (disposed) return
    if (blocked()) {
      cancelTravel()
      prevTc = null
      hair?.setExternal(null)
      canvas.style.opacity = '0'
      setShown(null)
      drawTwin()
      gone = seen = null
      // preloading never stalls while she sleeps (the canvas is transparent then); a hidden tab has no rAF: the preload's timer covers it
      if (warmQ.length && !document.hidden) {
        renderer.setScissorTest(false)
        warmStep()
        renderer.clear()
        schedule()
      }
      return // woken by visibilitychange / body class / IO
    }
    // lite: 10 fps unfocused; 30 fps when one render costs more than 5 ms of main thread (a slow machine or a busy tab); quality 0: 30 fps
    const capMs = lite && !document.hasFocus() ? 98 : (lite && cost > 5) || qcap ? 28 : 0
    if (capMs && performance.now() - lastDraw < capMs) { schedule(); return }
    const fStart = performance.now()
    lastDraw = fStart
    drew = false
    msRender = 0
    let msLife = 0
    let msHair = 0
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
          canvas.style.left = `${Math.round(pk.left - pk.width * bleed())}px`
          canvas.style.top = `${Math.round(pk.top - pk.height * bleed())}px`
          canvas.style.width = `${Math.round(pk.width * (1 + 2 * bleed()))}px`
          canvas.style.height = `${Math.round(pk.height * (1 + 2 * bleed()))}px`
          sized = ''
        }
      } else if (reduced || (!shown && !trav && !gone) || (!shown && !trav && arriving(best))) {
        // (a section's arrival gag slides its slot in by itself: she comes with it instead of flying to where it starts and being carried off again)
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
        // the drop from the intro already falls at the hero's own framing: blending from the loader's close-up showed a zoomed face cropped by the hero-sized canvas
        const fromShot = drop ? best.dataset.shot : trav ? tshot.to : dead ? seen?.shot ?? gone?.shot : shown ? shown.dataset.shot : gone?.shot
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
    if (prevTc && !(trav && tl)) {
      prevTc = null // the flight is over: no more inertia
      hair?.setExternal(null)
    }
    // a slot can ask for another model (data-model, e.g. the journey growing family member); no attribute = hers
    const wm = (shown ?? trav?.target)?.dataset.model || MASCOT_OUTFIT
    if (wm !== wantModel) {
      wantModel = wm
      swapModel(wm)
    }
    syncMini()
    if (!shown && !trav) {
      if (warmQ.length) {
        warmStep() // the buffer was just cleared and nothing else is drawn: the warm corner is never seen
        renderer.setScissorTest(false)
        renderer.clear()
      }
      if (drawTwin() || warmQ.length) schedule()
      return // nothing else to draw: the canvas stays cleared until a slot or a wake-up
    }
    if (trav && tl) {
      // Travelling: her own box (slot-local, or screen on the fixed layer), camera blended between the two shots.
      const now = performance.now()
      const dtSec = Math.min(0.1, (now - last) / 1000) // (a long gap, alt-tab: never integrate it in one step, or the hair and her pose jump)
      if (hair) {
        // inertia of the flight: the hair stays behind (screen velocity of her travel box -> world units)
        const sb = tbScreen()
        if (sb && sb.height > 0) {
          const cx = sb.left + sb.width / 2
          const cy = sb.top + sb.height / 2
          if (prevTc && now > prevTc.at) {
            const sec = (now - prevTc.at) / 1000
            const vhOf = (k?: string) => (SHOTS[k as keyof typeof SHOTS] ?? SHOTS.full).vh
            const wpp = (vhOf(tshot.from) + (vhOf(tshot.to) - vhOf(tshot.from)) * tshot.t) / sb.height
            inertia.set((-0.35 * ((cx - prevTc.x) / sec) * wpp), (0.35 * ((cy - prevTc.y) / sec) * wpp), 0)
            if (inertia.length() > 1.2) inertia.setLength(1.2)
            hair.setExternal(inertia)
          }
          prevTc = { x: cx, y: cy, at: now }
        }
      }
      const w0 = performance.now()
      life.update(dtSec, (shown ?? trav?.target)?.id === 'gglass' ? null : pointer, headYawOf(shown ?? trav?.target)) /* behind the glass she looks at the visitor, not at the cursor */
      const w1 = performance.now()
      hair?.update(dtSec)
      msLife = w1 - w0
      msHair = performance.now() - w1
      last = now
      const tb = tl
      if (tb.width > 0 && tb.height > 0) {
        const k = 1 + 2 * bleed()
        const cw = Math.round(tb.width * k)
        const ch = Math.round(tb.height * k)
        if (hostPs !== 1) { hostPs = 1; sized = ''; bufKey = '' }
        fit(cw, ch, Math.round(tb.left - tb.width * bleed()), Math.round(tb.top - tb.height * bleed()))
        frameShot(tshot.from, k, tshot.to, tshot.t)
        camera.aspect = cw / ch
        camera.updateProjectionMatrix()
        if (area(inter(toBox(toScreen(tb, trav.space)), { l: 0, t: 0, r: vw, b: vh })) > 0) {
          renderer.setViewport(0, 0, cw, ch)
          draw()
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
        const dtSec = Math.min(0.1, (now - last) / 1000) // (a long gap, alt-tab: never integrate it in one step, or the hair and her pose jump)
        const w0 = performance.now()
        life.update(dtSec, (shown ?? trav?.target)?.id === 'gglass' ? null : pointer, headYawOf(shown ?? trav?.target)) /* behind the glass she looks at the visitor, not at the cursor */
        const w1 = performance.now()
        hair?.update(dtSec)
        msLife = w1 - w0
        msHair = performance.now() - w1
        last = now
        seen = { box: new DOMRect(full.l, full.t, full.r - full.l, full.b - full.t), shot: shown.dataset.shot }
        if (hosted) {
          const k = 1 + 2 * bleed()
          const cw = Math.round(fw * k)
          const ch = Math.round(fh * k)
          const ox = body === shown ? 0 : body.offsetLeft
          const oy = body === shown ? 0 : body.offsetTop
          const op = shown.offsetParent as HTMLElement | null
          const ps = op && op.offsetWidth > 0 ? Math.min(3, Math.max(1, Math.round((op.getBoundingClientRect().width / op.offsetWidth) * 10) / 10)) : 1
          if (ps !== hostPs) { hostPs = ps; sized = ''; bufKey = '' }
          fit(cw, ch, ox - fw * bleed(), oy - fh * bleed())
          frameShot(shown.dataset.shot, k)
          camera.aspect = cw / ch
          camera.updateProjectionMatrix()
          if (area(vis) > 0) {
            renderer.setViewport(0, 0, cw, ch)
            draw()
          }
        } else {
          if (hostPs !== 1) { hostPs = 1; sized = ''; bufKey = '' }
          fit(vw, vh)
          // a shifted / zoomed shot draws into the slot grown by `bleed` on every side (clipped to the screen only), so she can leave her slot
          // glass slot: the launch lifts it, and her body (not just the slot) has to keep drawing below its edge. The loader's slot (`lgm`)
          // gets room all round too: it is lifted by the boop and its poses (arms up, spread) leave the box, so a box-sized scissor showed flat cuts.
          const gb = shown.id === 'gglass' ? 3 : shown.id === 'lgm' ? 1 : shifted() ? bleed() : 0
          const gk = 1 + 2 * gb
          frameShot(shown.dataset.shot, gk)
          const ew = fw * gk
          const eh = fh * gk
          const el = full.l - fw * gb
          const et = full.t - fh * gb
          camera.aspect = ew / eh
          camera.updateProjectionMatrix()
          if (area(vis) > 0) {
            renderer.setViewport(el, vh - (et + eh), ew, eh)
            if (gb) {
              const sl = Math.max(0, el)
              const st = Math.max(0, et)
              const sr = Math.min(vw, el + ew)
              const sb = Math.min(vh, et + eh)
              renderer.setScissor(sl, vh - sb, Math.max(0, sr - sl), Math.max(0, sb - st))
            } else renderer.setScissor(vis.l, vh - vis.b, vis.r - vis.l, vis.b - vis.t)
            renderer.setScissorTest(true)
            draw()
          }
        }
      }
    }
    drawTwin()
    if (drew && gov) {
      // one sample per drawn frame: iv = time since the previous drawn frame (null when a cap decides the pace), work = our CPU ms
      // (not while models are preloading: their uploads and links are not what her frames cost)
      const work = msLife + msHair + msRender
      if (!warmQ.length && !preloading) gov.sample({ now: fStart, iv: capMs ? null : prevDrawAt ? fStart - prevDrawAt : null, work })
      prevDrawAt = fStart
      emaHair += (msHair - emaHair) * 0.06
      emaRender += (msRender - emaRender) * 0.06
      emaWork += (work - emaWork) * 0.06
    }
    schedule()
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

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const el = byBody.get(e.target)
      if (!el) continue
      known.add(el)
      if (e.isIntersecting) inView.add(el)
      else inView.delete(el)
    }
    wake()
  })
  const observe = () =>
    slots().forEach((el) => {
      const b = bodyOf(el)
      byBody.set(b, el)
      io.observe(b)
    })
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
  const onVis = () => { if (!document.hidden) last = performance.now() }
  document.addEventListener('visibilitychange', onVis)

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
    document.removeEventListener('visibilitychange', onVis)
    slots().forEach((el) => el.classList.remove('has-3d'))
  })

  // ---- adaptive quality: starts from the saved level (or a guess from the hardware), then follows the measured frame cost ----
  const applyQuality = (l: Level) => {
    const Q = QUALITY[l]
    curLevel = l
    const pr = pixelRatioFor(l, window.devicePixelRatio || 1)
    basePr = pr
    bufKey = ''
    sized = '' // the pixel cap in fit() depends on the base ratio
    if (renderer.getPixelRatio() !== pr) renderer.setPixelRatio(pr)
    if (twin && twin.r.getPixelRatio() !== pr) {
      twin.r.setPixelRatio(pr)
      twin.key = ''
    }
    const sh = rig.shadow.shadow
    if (sh.mapSize.x !== Q.shadowSize) {
      sh.mapSize.set(Q.shadowSize, Q.shadowSize)
      sh.map?.dispose()
      sh.map = null // three recreates it at the next shadow pass
      fc = 0
    }
    shadowEvery = lite ? Math.max(3, Q.shadowEvery) : Q.shadowEvery
    rig.env.envQ.value = Q.pcss
    outlines.forEach((o) => (o.visible = Q.outline))
    hair?.setEnabled(Q.hair !== 'off')
    hair?.setDetail(Q.hair === 'lite' ? 'lite' : 'full')
    twinHairOn = Q.twinHair
    twin?.hair?.setEnabled(twinHairOn)
    twinAllowed = Q.twin
    miniAllowed = Q.mini
    miniEvery = Q.miniEvery
    qcap = Q.capMs
    wake()
  }
  const hw = { cores: navigator.hardwareConcurrency, memory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory }
  const forcedLevel = readForced(location.search)
  const startAt = startLevel({ saved: loadSaved(Date.now()), ...hw, lite })
  const g = new Governor({
    level: forcedLevel ?? startAt.level,
    cap: startAt.cap,
    now: performance.now(),
    onChange: (e) => {
      applyQuality(e.to)
      if (!g.snapshot().forced) saveLevel(e.to, g.snapshot().cap, Date.now())
    },
  })
  gov = g
  if (forcedLevel !== null) g.force(forcedLevel, performance.now())
  applyQuality(g.level)
  // Forced level from any build: window.__mascotQuality = 0..4 (null = automatic again). The URL form is ?q=0..4.
  Object.defineProperty(window, '__mascotQuality', { configurable: true, get: () => g.level, set: (v) => g.force(clampLevel(v), performance.now()) })
  cleanups.push(() => { delete (window as unknown as { __mascotQuality?: unknown }).__mascotQuality })

  if (process.env.NODE_ENV !== 'production') {
    Object.assign((window as unknown as { __mascot: object }).__mascot, {
      stats: () => ({
        quality: g.snapshot(),
        levelName: LEVEL_NAME[g.level],
        pixelRatio: renderer.getPixelRatio(),
        shadowEvery,
        shadowSize: rig.shadow.shadow.mapSize.x,
        pcss: rig.env.envQ.value,
        outlines: outlines[0]?.visible ?? null,
        twin: { allowed: twinAllowed, built: !!twin?.ready, ms: twinMs, models: [...(twin?.models.keys() ?? [])], at: twin?.at?.id ?? null },
        mini: { allowed: miniAllowed, slug: mini?.slug ?? null, every: miniEvery },
        objs: (() => { let n = 0; scene.traverse(() => n++); return n })(),
        warm: warmQ.length,
        preloading,
        gpu: { mb: Math.round(gpuBytes / 1e6), shared: sharedTex.size, counted: counted.size, built: [...models.keys()], textures: renderer.info.memory.textures, programs: renderer.info.programs?.length ?? 0 },
        hair: hair?.stats() ?? null,
        hairMs: emaHair,
        renderMs: emaRender,
        workMs: emaWork,
        reduced,
        lite,
      }),
    })
    // Inside the studio's iframe: re-apply its saved settings as soon as she is ready (the studio's own timers can fire before the load ends)
    if (window.name === 'animlab') {
      try {
        const o = JSON.parse(localStorage.getItem('rk-lab-hair') || 'null') as { tune?: Partial<import('./physmap').HairTune>; quality?: unknown; debug?: boolean } | null
        if (o?.tune) hair?.setTune(o.tune)
        if (clampLevel(o?.quality) !== null) g.force(clampLevel(o?.quality), performance.now())
        if (o?.debug) hair?.setDebug(true)
      } catch {}
    }
    // The studio (/lab/anim, tab "Fisica") tunes the hair and forces quality levels over its own channel; clips.ts ignores these messages
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel('animlab')
      type Tune = Partial<import('./physmap').HairTune>
      bc.onmessage = (e: MessageEvent) => {
        const d = e.data as Record<string, unknown> | null
        if (!d || typeof d !== 'object') return
        if (d.hair && typeof d.hair === 'object') {
          hair?.setTune(d.hair as Tune)
          twin?.hair?.setTune(d.hair as Tune)
          wake()
        }
        if (d.hairReset === true) {
          hair?.reset()
          twin?.hair?.reset()
        }
        if (typeof d.hairDebug === 'boolean') {
          hair?.setDebug(d.hairDebug)
          wake()
        }
        if ('quality' in d) g.force(clampLevel(d.quality), performance.now())
        if (d.qualityForget === true) {
          clearSaved()
          g.force(startLevel({ saved: null, ...hw, lite }).level, performance.now())
          g.force(null, performance.now())
        }
      }
      cleanups.push(() => bc.close())
    }
  }

    // ---- other models (journey stages, family): built the first time they are asked for, cached, swapped in place ----
    type Built = { root: import('three').Group; life: ReturnType<typeof createLife>; hair: ReturnType<typeof createHair> | null; bytes: number; pj?: PbJson | null; tex?: import('three').Texture[]; free?: () => void }
    const models = new Map<string, Built>([[MASCOT_OUTFIT, { root, life, hair, bytes: 0 }]])
    let curModel = MASCOT_OUTFIT
    const building = new Map<string, Promise<Built | null>>()
    // GPU texture memory the preload may fill (content-shared textures counted once). Chrome reports deviceMemory up to 8 (GB).
    const devMem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
    const budget = devMem === undefined ? 1.2e9 : devMem >= 8 ? 1.8e9 : devMem >= 4 ? 8e8 : 4e8
    // by Source: material uniforms hold clones of each texture (same Source = one GPU texture in three's cache)
    type Src = import('three').Source
    const counted = new Set<Src>()
    const srcVersion = new Map<Src, number>() // Source.version at upload time
    let gpuBytes = 0
    const keepImg = new Set<Src>([...uploaded].map((t) => t.source)) // her own: the twin uploads them again into its context
    for (const t of uploaded) if (!counted.has(t.source)) { counted.add(t.source); srcVersion.set(t.source, t.source.version); gpuBytes += texBytes(t) }
    /** Draws every mesh of `r` once (warmStep, inside her frames) and resolves when all are done. */
    const warmModelDraw = (r: import('three').Object3D) =>
      new Promise<void>((done) => {
        const meshes: import('three').Mesh[] = []
        r.traverse((o) => { if ((o as import('three').Mesh).isMesh) meshes.push(o as import('three').Mesh) })
        if (!meshes.length) return done()
        warmQ.push({ root: r, meshes, i: 0, done })
        wake()
        // a hidden tab runs no frames: finish there off screen (nothing is shown, the buffer is cleared after each step)
        const hid = () => {
          if (disposed || !warmQ.some((j) => j.root === r)) return
          if (document.hidden) { renderer.setScissorTest(false); warmStep(); renderer.clear() }
          setTimeout(hid, document.hidden ? 30 : 500)
        }
        setTimeout(hid, 500)
      })
    let chain: Promise<unknown> = Promise.resolve()
    /** Load, materials, compile, texture upload and warm draw of one model, one build at a time (three's Cache is global). `pre`: give up over the budget. */
    const doBuild = async (slug: string, pre: boolean): Promise<Built | null> => {
      try {
        await mainKeyed
        const b = mascotBase(slug).replace(/\/$/, '')
        const loader = new GLTFLoader()
        loader.setMeshoptDecoder(MeshoptDecoder)
        const glb = async () => loader.parseAsync(await fetchArt(`${b}/${MASCOT_GLB}`), `${b}/`)
        const [gltf, mats, pj] = await Promise.all([
          glb(),
          fetch(`${b}/mats.json`).then((r) => { if (!r.ok) throw new Error(`mats.json ${r.status}`); return r.json() }),
          MASCOT_PHYS && !reduced ? fetch(`${b}/${MASCOT_PHYS}`).then((r) => (r.ok ? r.json() : null)).catch(() => null) : Promise.resolve(null),
        ])
        const r = gltf.scene
        shareSkeletons(r)
        r.userData.slug = slug
        // Same texture decoding as her own load (no colour conversion, no premultiply): the material loader reads these bitmaps from three's cache.
        // Textures decoded with the browser defaults come out washed out and lose their alpha (eyes, cloth).
        const texKeys: string[] = []
        JSON.stringify(mats, (k, v) => { if (k === 'tex' && typeof v === 'string' && v && !texKeys.includes(v)) texKeys.push(v); return v })
        const keys = new Map<string, string>()
        const blobs = new Map<string, Blob>()
        await Promise.all(texKeys.map(async (u) => {
          try {
            const blob = new Blob([await fetchArt(`${b}/${u}`)])
            blobs.set(u, blob)
            const k = await digest(blob)
            if (k) keys.set(u, k)
          } catch { /* the manager reports it */ }
        }))
        // decoded off the main thread; a bitmap that ends up unused (the texture came from another model) is closed below
        THREE.Cache.enabled = true
        const mine: string[] = []
        const bmps: Promise<ImageBitmap>[] = []
        for (const [u, blob] of blobs) {
          const bp = createImageBitmap(blob, { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
          bp.catch(() => {})
          bmps.push(bp)
          THREE.Cache.add(`${b}/${u}`, bp)
          mine.push(`${b}/${u}`)
        }
        let started = false
        await new Promise<void>((resolve, reject) => {
          const manager = new THREE.LoadingManager()
          manager.onStart = () => (started = true)
          manager.onError = () => reject(new Error('texture load failed'))
          manager.onLoad = () => resolve()
          applyLilMaterials(r, mats, b, rig, { maxTextures: renderer.capabilities.maxTextures, manager, sticker: true, shared: sharedTex, texKey: (f) => keys.get(f) })
          if (!started) resolve()
        }).finally(() => {
          mine.forEach((u) => THREE.Cache.remove(u))
          THREE.Cache.enabled = false
        })
        if (disposed) return null
        const tex = new Set<import('three').Texture>()
        r.traverse((o) => {
          const m = (o as import('three').Mesh).material
          for (const mat of Array.isArray(m) ? m : m ? [m] : []) {
            const u = (mat as import('three').ShaderMaterial).uniforms
            if (u) for (const k in u) { const v = u[k]?.value as import('three').Texture | null; if (v?.isTexture) tex.add(v) }
          }
        })
        const used = new Set<unknown>([...tex].map((t) => t.source.data))
        for (const bp of bmps) void bp.then((bm) => { if (!used.has(bm)) bm.close() }, () => {})
        // cloning a texture into a material marks its Source as changed: put the version back for the ones already on the GPU, or three
        // uploads them all over again (from a bitmap that is closed by now)
        for (const t of tex) { const v = srcVersion.get(t.source); if (v !== undefined) t.source.version = v }
        const fresh = new Map<Src, import('three').Texture>()
        for (const t of tex) if (!counted.has(t.source) && !fresh.has(t.source)) fresh.set(t.source, t)
        let add = 0
        for (const t of fresh.values()) add += texBytes(t)
        if (pre && gpuBytes + add > budget) {
          // over the preload budget: nothing uploaded, built on demand later (its textures are dropped with it)
          for (const t of fresh.values()) (t.source.data as ImageBitmap | null)?.close?.()
          for (const [k, t] of sharedTex) if (fresh.has(t.source)) sharedTex.delete(k)
          r.traverse((o) => (o as import('three').Mesh).geometry?.dispose())
          return null
        }
        // built ahead (nobody is waiting for it): every step waits for a still page. As soon as a slot asks for it, it goes full speed.
        const pace = async () => { for (let i = 0; pre && i < 60 && !disposed && wantModel !== slug && performance.now() - lastScroll < 300; i++) await new Promise<void>((ok) => setTimeout(ok, 60)) }
        await compileChunked(renderer, r, new THREE.PerspectiveCamera(FOV, 1, 0.1, 50), scene, pre && FIREFOX ? pace : undefined)
        if (disposed) return null
        for (const v of fresh.values()) { await pace(); renderer.initTexture(v); await tick() } // one per task: a 1024 px upload with its mipmaps is 5-20 ms
        await chunked(tex, (v) => renderer.initTexture(v), 4) // the clones of an uploaded Source are cache hits
        await gpuIdle(renderer)
        if (disposed) return null
        // shadow-pass programs, bone / morph textures and vertex buffers: made now, not in the first frame she wears it
        await warmModelDraw(r)
        if (disposed) return null
        // uploaded: the decoded copy in memory is no longer needed (her own stay: the twin's context uploads them again)
        gpuBytes += add
        // a model a twin slot of this page shows keeps its decoded textures: the twin uploads them into its own context (then frees them)
        // (any model a twin slot may show: the one picked later, e.g. /c's second avatar, shares textures with this one, and whichever built first closed them for both)
        const twinWants = !!document.querySelector('[data-twin][data-model]')
        const closers: (() => void)[] = []
        for (const [src] of fresh) {
          counted.add(src)
          srcVersion.set(src, src.version)
          if (keepImg.has(src)) continue
          if (twinWants) closers.push(() => (src.data as ImageBitmap | null)?.close?.())
          else (src.data as ImageBitmap | null)?.close?.()
        }
        const lf = createLife(r, { reduced })
        stashRest(r)
        const hr = !reduced ? createHair(r, pj && isPbJson(pj) ? pj : null, { scene }) : null
        // not in the scene graph until it is worn (swapTo): a hidden model would still cost a full matrix update in every render
        const built: Built = { root: r, life: lf, hair: hr, bytes: add, pj: pj && isPbJson(pj) ? pj : null, tex: [...tex], free: () => { closers.splice(0).forEach((f) => f()) } }
        models.set(slug, built)
        return built
      } catch (e) {
        console.warn(`[mascot] model "${slug}" failed, keeping the current one`, e)
        return null
      }
    }
    const buildModel = (slug: string, pre = false): Promise<Built | null> => {
      let p = building.get(slug)
      if (p) return p
      p = chain.then(() => doBuild(slug, pre))
      chain = p.catch(() => {})
      building.set(slug, p)
      void p.then((m) => { if (!m) building.delete(slug) })
      return p
    }
    let swapSeq = 0
    let warmSiblings: (slug: string) => void = () => {}
    const siblings = (slug: string) => Object.values(FAMILY_OUTFITS).find((l) => l.some((o) => o.slug === slug))?.map((o) => o.slug).filter((x) => x !== slug) ?? []
    const swapTo = async (slug: string) => {
      const seq = ++swapSeq
      const twirl = !reduced && !document.hidden && slug !== curModel && root.visible && siblings(curModel).includes(slug) // same girl, other clothes
      spin = null
      // not built yet, and it is someone else: show nothing in the slot while it builds (she used to stand in as the main model for ~2 s, which read as a glitch)
      if (!twirl && slug !== curModel && !models.has(slug)) root.visible = false
      const nb = models.get(slug) ?? (await buildModel(slug))
      if (disposed || seq !== swapSeq) return
      if (twirl && nb) {
        spin = { t0: performance.now(), land: 0 }
        wake()
        await new Promise<void>((r) => setTimeout(r, SPIN_BACK))
        if (disposed || seq !== swapSeq) return
      }
      if (spin) { if (nb) spin.land = performance.now(); else spin = null }
      if (!nb) { root.visible = true; return } // build failed: she keeps the slot
      if (slug === curModel) { root.visible = true; return }
      scene.remove(root)
      root = nb.root
      life = nb.life
      hair = nb.hair
      curModel = slug
      scene.add(root)
      root.visible = true
      root.updateMatrixWorld(true)
      box = new THREE.Box3().setFromObject(root)
      modelH = box.max.y - box.min.y
      top = box.max.y
      Object.assign(SHOTS, shotsOf())
      sm = null
      outlines.length = 0
      root.traverse((o) => { if (o.name.endsWith(':outline')) outlines.push(o) })
      applyQuality(curLevel)
      life.setPose(getPose())
      life.play(getClip())
      hair?.reset()
      wake()
    }
    swapModel = (slug) => { void swapTo(slug).then(() => { if (curModel === slug && slug !== MASCOT_OUTFIT) warmSiblings(slug) }) } // the rest of her wardrobe follows once she is on
    modelSrc = async (slug) => {
      const b = models.get(slug) ?? (await buildModel(slug))
      return b && b.tex ? { root: b.root, hair: b.hair, pj: b.pj ?? null, tex: b.tex, release: () => b.free?.() } : null
    }
    miniSrc = () => {
      const b = models.get(curModel)
      return b ? { slug: curModel, root: b.root, hair: b.hair, top } : null
    }
    // The loader only waits for HER. The other models are neither downloaded nor built until the visitor is about to meet them:
    // all of them up front was 35 MB of outfits most visits never open. /c shows its giveaway pair right away, so that one starts
    // after the reveal; the portfolio starts when #avatars comes on screen, first outfits first (what a sheet opens on), and
    // a member's other outfits when her sheet opens (or her strip is hovered). Anything asked for sooner is built on demand.
    if (disposed) throw new Error('disposed')
    const idle = () => new Promise<void>((r) => {
      if (document.hidden) return void setTimeout(r, 50)
      if ('requestIdleCallback' in window) requestIdleCallback(() => r(), { timeout: 2500 })
      else setTimeout(r, 150)
    })
    // never in the middle of a scroll: decoding, linking and uploading a model are what a scroll hitch is made of (4 s cap)
    const calm = async () => { for (let i = 0; i < 16 && !disposed && performance.now() - lastScroll < 350; i++) await new Promise<void>((r) => setTimeout(r, 250)); await idle() }
    let ahead = 0
    const buildAhead = async (slugs: string[]) => {
      ahead++
      preloading = true
      for (const slug of slugs) {
        if (disposed) return
        if (models.has(slug) || building.has(slug)) continue
        await calm()
        await buildModel(slug, true)
      }
      preloading = --ahead > 0
    }
    setWarm((slug) => {
      if (disposed) return
      if (slug !== MASCOT_OUTFIT) void buildModel(slug)
    })
    warmSiblings = (slug) => { if (!lite && !disposed) void buildAhead(siblings(slug)) }
    if (wantModel !== MASCOT_OUTFIT) swapModel(wantModel)
    void (async () => {
      await new Promise<void>((r) => setTimeout(r, 6000)) // her first seconds (loader hand-off, hero fall) run untouched
      if (disposed) return
      // Her twin (the gag renderer: second context, shader links, texture uploads, warm draw)
      if (!lite && !reduced) {
        preloading = true
        ahead++
        await idle()
        await Promise.race([buildTwin().catch(() => {}), new Promise<void>((r) => setTimeout(r, 25000))])
        preloading = --ahead > 0
      }
      if (disposed || !others.length) return
      if (onCommissions) return void buildAhead(others)
      const fam = document.getElementById('avatars')
      if (!fam) return
      const io = new IntersectionObserver((es) => {
        if (!es.some((e) => e.isIntersecting)) return
        io.disconnect()
        const first = Object.values(FAMILY_OUTFITS).map((o) => o[0].slug)
        void buildAhead(others.filter((x) => first.includes(x)))
      }, { rootMargin: '-1px 0px' })
      io.observe(fam)
      cleanups.push(() => io.disconnect())
    })()
    // the governor's warm-up starts now, at the reveal (the quality level is final from the first frame; it only ever moves after 3 s of real frames)
    g.restart(performance.now() + 2000)
    setLoad({ state: 'ready', pct: 100 })
    cleanups.push(() => {
      for (const [slug, m] of models) {
        if (slug === MASCOT_OUTFIT) continue
        m.hair?.dispose()
        m.root.traverse((o) => {
          const mm = o as import('three').Mesh
          mm.geometry?.dispose()
          for (const mat of Array.isArray(mm.material) ? mm.material : mm.material ? [mm.material] : []) mat.dispose()
        })
      }
    })
  wake()
  return dispose
  } catch (e) {
    dispose()
    slots().forEach((el) => el.classList.remove('has-3d'))
    throw e
  }
}
