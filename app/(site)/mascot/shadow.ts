import type { Pose } from './director'
import { MASCOT_GLB, MASCOT_OUTFIT, mascotBase } from './config'
import { fetchArt } from '../lib/art'

// Real shadows for the launch countdown: the mascot's own model (airi.glb), skinned and posed by `life`, drawn as a flat
// black silhouette from the light's point of view (behind her, so we see her back), into a small offscreen WebGL canvas.
// Each figure copies that frame into two 2D canvases the page lays on the floor: a sharp one near the feet and a blurred
// one far away (penumbra). One renderer, figures drawn one after another, 30 fps. The crew are clones of the same rig
// with accessories (ears, tails, a hat) and different proportions, so every silhouette reads differently.

export type Kind = 'her' | 'cat' | 'bunny' | 'chibi' | 'tall' | 'fox'
export type Figure = { kind: Kind; sharp: HTMLCanvasElement; soft: HTMLCanvasElement; on: boolean }
export type V3 = [number, number, number]
/** Her fishing gear and the ball, in world units (her feet at x=z=0, floor at `floor`). Drawn into her silhouette. */
export type Gear = { show: number; flex: number; hook: V3 | null; sag: number; ball: V3 | null }
export type ShadowRig = {
  figure(kind: Kind): Figure | null
  setPose(kind: Kind | 'all', p: Pose): void
  gear(g: Partial<Gear>): void
  /** world position of the rod tip (last frame) */
  tip(): V3
  /** world point -> her canvas, 0..1 (can be outside for points off frame) */
  project(p: V3): [number, number]
  /** model height, floor height, ball radius, the light's horizontal direction (door -> room) and its sideways axis */
  unit: number; floor: number; ballR: number; light: [number, number]; side: [number, number]
  dispose(): void
}

// tall canvas: the light's horizon at the top, her feet near the bottom
const W = 300, H = 520

export async function startShadowRig(): Promise<ShadowRig | null> {
  const THREE = await import('three')
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
  const { MeshoptDecoder } = await import('three/examples/jsm/libs/meshopt_decoder.module.js')
  const { clone } = await import('three/examples/jsm/utils/SkeletonUtils.js')
  const { createLife } = await import('./life')

  const gl = document.createElement('canvas')
  let renderer: import('three').WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: true, alpha: true, failIfMajorPerformanceCaveat: true })
  } catch {
    return null // no WebGL: the page keeps the CSS silhouettes
  }
  renderer.setPixelRatio(1)
  renderer.setSize(W, H, false)
  renderer.setClearColor(0x000000, 0)

  const loader = new GLTFLoader()
  loader.setMeshoptDecoder(MeshoptDecoder)
  let gltf: Awaited<ReturnType<typeof loader.loadAsync>>
  try {
    gltf = await loader.parseAsync(await fetchArt(`${mascotBase(MASCOT_OUTFIT)}${MASCOT_GLB}`), mascotBase(MASCOT_OUTFIT))
  } catch {
    renderer.dispose()
    return null
  }
  const ink = new THREE.MeshBasicMaterial({ color: 0x000000 })
  const pristine = gltf.scene
  pristine.traverse((o) => {
    const m = o as import('three').Mesh
    if (m.isMesh) { m.material = ink; m.frustumCulled = false }
  })
  pristine.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(pristine)
  const h = box.max.y - box.min.y
  const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2

  // The camera IS the light: the doorway behind her, at about her head height, 1.7 heights back, tilted down so the
  // light's horizon sits at the top of the canvas (the page pins that line to the base of the far wall) and her feet
  // at the bottom. Anything on the floor then lands on the page by the same projection as her shadow: further from the
  // door = higher and smaller, closer = lower and bigger.
  const FOV = 36, PITCH = THREE.MathUtils.degToRad(16)
  const LH = box.min.y + h * 1.08, D = h * 1.7
  const camera = new THREE.PerspectiveCamera(FOV, W / H, 0.05, 100)
  // a three-quarter view from behind: a straight-back silhouette is a blob (hair over everything); from the side the
  // light catches the face profile, an ear, the bust and a gap between the legs, so the shadow reads as her
  const YAW = THREE.MathUtils.degToRad(32)
  camera.position.set(-Math.sin(YAW) * D, LH, -Math.cos(YAW) * D)
  camera.lookAt(camera.position.x + Math.sin(YAW) * Math.cos(PITCH), LH - Math.sin(PITCH), camera.position.z + Math.cos(YAW) * Math.cos(PITCH))
  const scene = new THREE.Scene()

  const bone = (root: import('three').Object3D, name: string) => {
    const node = (root.userData.humanoid as Record<string, string> | undefined)?.[name]
    return node ? root.getObjectByName(node) ?? root.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(node)) ?? null : null
  }
  /** add a mesh at a world position/rotation, then parent it to a bone so it follows the pose */
  const stick = (root: import('three').Object3D, boneName: string, geo: import('three').BufferGeometry, pos: [number, number, number], rot: [number, number, number] = [0, 0, 0], scale: [number, number, number] = [1, 1, 1]) => {
    const m = new THREE.Mesh(geo, ink)
    m.frustumCulled = false
    m.position.set(...pos); m.rotation.set(...rot); m.scale.set(...scale)
    root.add(m)
    root.updateMatrixWorld(true)
    const b = bone(root, boneName)
    if (b) b.attach(m)
  }

  type Fig = Figure & { root: import('three').Object3D; life: ReturnType<typeof createLife>; ctx: CanvasRenderingContext2D; ctxS: CanvasRenderingContext2D }
  const figs = new Map<Kind, Fig>()
  const make = (kind: Kind): Fig => {
    // always a clone: the pristine scene keeps its bind pose, so every life starts from the same rest
    const root = clone(pristine)
    root.updateMatrixWorld(true)
    const head = bone(root, 'Head')
    const hp = new THREE.Vector3()
    head?.getWorldPosition(hp)
    const top = box.max.y, hx = hp.x || 0, hz = hp.z || 0
    if (kind === 'cat' || kind === 'fox') {
      const ear = new THREE.ConeGeometry(h * (kind === 'fox' ? 0.03 : 0.026), h * (kind === 'fox' ? 0.085 : 0.06), 12)
      for (const s of [-1, 1]) stick(root, 'Head', ear, [hx + s * h * 0.045, top - h * 0.01, hz], [0, 0, -s * 0.35])
      // the tail sticks out sideways and down from the hips, so it shows in the silhouette from behind
      const hip = new THREE.Vector3(); bone(root, 'Hips')?.getWorldPosition(hip)
      if (kind === 'cat') {
        const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(h * 0.08, -h * 0.05, -h * 0.03), new THREE.Vector3(h * 0.17, h * 0.02, -h * 0.04), new THREE.Vector3(h * 0.19, h * 0.13, -h * 0.03)])
        stick(root, 'Hips', new THREE.TubeGeometry(curve, 24, h * 0.012, 8), [hip.x, hip.y - h * 0.03, hip.z - h * 0.04])
      } else {
        stick(root, 'Hips', new THREE.SphereGeometry(h * 0.05, 16, 12), [hip.x + h * 0.13, hip.y - h * 0.1, hip.z - h * 0.06], [0, 0, 0.9], [1, 2.6, 1])
      }
    } else if (kind === 'bunny') {
      const ear = new THREE.SphereGeometry(h * 0.022, 12, 10)
      for (const s of [-1, 1]) stick(root, 'Head', ear, [hx + s * h * 0.03, top + h * 0.06, hz], [0, 0, -s * 0.18], [1, 4.4, 0.6])
    } else if (kind === 'tall') {
      stick(root, 'Head', new THREE.CylinderGeometry(h * 0.045, h * 0.05, h * 0.11, 20), [hx, top + h * 0.045, hz])
      stick(root, 'Head', new THREE.CylinderGeometry(h * 0.09, h * 0.09, h * 0.01, 24), [hx, top - h * 0.005, hz])
      root.scale.set(0.9, 1.08, 0.9)
    } else if (kind === 'chibi') {
      root.scale.setScalar(0.66)
      head?.scale.multiplyScalar(1.7)
    }
    root.position.set(-cx * root.scale.x, 0, -cz * root.scale.z)
    scene.add(root)
    root.visible = false
    const sharp = document.createElement('canvas'), soft = document.createElement('canvas')
    sharp.width = soft.width = W; sharp.height = soft.height = H
    const life = createLife(root, { reduced: false })
    if (kind === 'her') buildRod(root)
    const f: Fig = { kind, sharp, soft, on: false, root, life, ctx: sharp.getContext('2d')!, ctxS: soft.getContext('2d')! }
    figs.set(kind, f)
    return f
  }

  // ---- fishing gear: a rod in her reel hand (part of her skeleton, so it poses with her), the line, hook and ball in world space
  const Yv = new THREE.Vector3(0, 1, 0)
  const ballR = h * 0.07
  const rod = new THREE.Group(), pivot = new THREE.Group(), tipEnd = new THREE.Object3D()
  const world = new THREE.Group() // line, hook, ball: drawn only with her
  scene.add(world)
  const line = new THREE.Mesh(new THREE.BufferGeometry(), ink)
  const hookM = new THREE.Mesh(new THREE.TorusGeometry(h * 0.018, h * 0.005, 6, 16, Math.PI * 1.35), ink)
  const sinker = new THREE.Mesh(new THREE.SphereGeometry(h * 0.009, 8, 6), ink)
  const ballM = new THREE.Mesh(new THREE.SphereGeometry(ballR, 20, 14), ink)
  for (const m of [line, hookM, sinker, ballM]) { m.frustumCulled = false; m.visible = false; world.add(m) }
  function buildRod(root: import('three').Object3D) {
    const up = bone(root, 'RightUpperArm'), hips = bone(root, 'Hips')
    const a = new THREE.Vector3(), b = new THREE.Vector3()
    up?.getWorldPosition(a); hips?.getWorldPosition(b)
    const side = !up || !hips || a.x >= b.x ? 'Right' : 'Left' // same "reel hand" life uses for her right-on-screen arm
    const hand = bone(root, `${side}Hand`)
    if (!hand) return
    root.updateMatrixWorld(true)
    hand.getWorldPosition(a)
    const L1 = h * 0.46, L2 = h * 0.4
    const base = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.006, h * 0.011, L1, 8), ink)
    base.position.y = L1 / 2 - h * 0.05
    const reel = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.022, h * 0.022, h * 0.016, 14), ink)
    reel.position.set(h * 0.022, h * 0.03, 0); reel.rotation.z = Math.PI / 2
    pivot.position.y = L1 - h * 0.05
    const top = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.0028, h * 0.006, L2, 6), ink)
    top.position.y = L2 / 2
    tipEnd.position.y = L2
    pivot.add(top, tipEnd)
    rod.add(base, reel, pivot)
    for (const m of [base, reel, top]) m.frustumCulled = false
    // at rest her arm hangs: the rod points forward and a little down, so raised arms hold it forward and up
    rod.position.copy(a)
    rod.quaternion.setFromUnitVectors(Yv, new THREE.Vector3(0, -Math.sin(0.6), Math.cos(0.6)))
    rod.scale.setScalar(0.001)
    scene.add(rod)
    hand.attach(rod)
  }
  const G: Gear = { show: 0, flex: 0, hook: null, sag: 0, ball: null }
  const tipW = new THREE.Vector3()
  const applyGear = () => {
    rod.scale.setScalar(Math.max(0.001, G.show))
    rod.visible = G.show > 0.01
    pivot.rotation.x = G.flex
    rod.updateMatrixWorld(true)
    tipEnd.getWorldPosition(tipW)
    if (G.hook && G.show > 0.01) {
      const hk = new THREE.Vector3(...G.hook)
      const mid = tipW.clone().lerp(hk, 0.5)
      mid.y -= G.sag
      const curve = new THREE.QuadraticBezierCurve3(tipW.clone(), mid, hk)
      line.geometry.dispose()
      line.geometry = new THREE.TubeGeometry(curve, 28, h * 0.0035, 4)
      line.visible = true
      hookM.position.copy(hk); hookM.position.y -= h * 0.018
      hookM.rotation.set(0, 0, Math.PI * 0.82)
      sinker.position.copy(hk)
      hookM.visible = sinker.visible = true
    } else line.visible = hookM.visible = sinker.visible = false
    if (G.ball) { ballM.position.set(...G.ball); ballM.visible = true } else ballM.visible = false
  }

  // build the crew while nobody is looking, one per idle moment, so adding one later costs nothing
  const crew: Kind[] = ['her', 'cat', 'bunny', 'chibi', 'tall', 'fox']
  const idle = (f: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(() => f(), { timeout: 800 }) : setTimeout(f, 50))
  const warm = () => { if (!alive) return; const k = crew.find((c) => !figs.has(c)); if (!k) return; make(k); idle(warm) }

  let alive = true, raf = 0, last = performance.now(), acc = 0
  const loop = (now: number) => {
    raf = 0
    if (!alive) return
    const dt = (now - last) / 1000
    last = now
    acc += dt
    if (acc >= 1 / 30) { // 30 fps is plenty for a blurred shadow
      const step = acc
      acc = 0
      const on = [...figs.values()].filter((f) => f.on)
      for (const f of on) f.life.update(step, null)
      const her = figs.get('her')
      if (her?.on) { her.root.updateMatrixWorld(true); applyGear() }
      for (const f of on) {
        for (const g of figs.values()) g.root.visible = g === f
        world.visible = f.kind === 'her'
        renderer.render(scene, camera)
        f.ctx.clearRect(0, 0, W, H); f.ctx.drawImage(gl, 0, 0)
        f.ctxS.clearRect(0, 0, W, H); f.ctxS.drawImage(gl, 0, 0)
      }
    }
    raf = requestAnimationFrame(loop)
  }
  raf = requestAnimationFrame(loop)
  idle(warm)

  return {
    figure(kind) {
      if (!alive) return null
      const f = figs.get(kind) ?? make(kind)
      f.on = true
      return f
    },
    setPose(kind, p) {
      for (const f of figs.values()) if (kind === 'all' || f.kind === kind) f.life.setPose(p)
    },
    gear(g) { Object.assign(G, g) },
    tip: () => [tipW.x, tipW.y, tipW.z],
    project(p) {
      const v = new THREE.Vector3(...p).project(camera)
      return [(v.x + 1) / 2, (1 - v.y) / 2]
    },
    unit: h,
    floor: box.min.y,
    ballR,
    light: [Math.sin(YAW), Math.cos(YAW)],
    side: [Math.cos(YAW), -Math.sin(YAW)],
    dispose() {
      alive = false
      if (raf) cancelAnimationFrame(raf)
      scene.traverse((o) => { const m = o as import('three').Mesh; if (m.isMesh && m.geometry && m.material === ink) m.geometry.dispose() })
      line.geometry.dispose()
      ink.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
