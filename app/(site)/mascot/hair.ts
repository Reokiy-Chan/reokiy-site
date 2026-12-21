import * as THREE from 'three'
import { createConstraints } from './constraints'
import {
  FALLBACK_COLLIDERS,
  FALLBACK_PRESETS,
  FALLBACK_RULES,
  HAIR_TUNE_DEFAULT,
  LITE_COLLIDERS,
  TUNE_RANGE,
  capsuleEnds,
  isPbJson,
  jointBase,
  planeNormal,
  u2g,
  type HairTune,
  type JointBase,
  type PbChain,
  type PbCollider,
  type PbJson,
} from './physmap'

export { isPbJson }
export type { PbJson, HairTune }

/**
 * Hair, ears, ribbons and skirts as chains of damped springs (see physmap.ts for the PhysBone translation). Our own solver:
 *  - every joint is a spring towards the pose of its parent, with a real frequency and damping, so it swings, overshoots and settles the same at 30,
 *    60 or 144 Hz (the library used before threw away two thirds of the speed on every step: hair followed her stiffly and stopped dead)
 *  - gusts travel through the hair: neighbouring strands move in turn, tips more than roots
 *  - plain numbers and one matrix product per bone, instead of ~8 objects updated for each one
 * Simulated in world space: the stage's root never moves (travel moves the canvas, framing the camera). Order per frame: life.update -> hair.update -> render.
 */

export type HairStats = { enabled: boolean; detail: 'full' | 'lite'; source: 'physbones.json' | 'fallback'; chains: number; joints: number; colliders: number; missing: string[]; resets: number; steps: number }
export type Hair = {
  update(dt: number): void
  reset(): void
  setEnabled(on: boolean): void
  setDetail(d: 'full' | 'lite'): void
  setTune(t: Partial<HairTune>): void
  getTune(): HairTune
  setExternal(v: THREE.Vector3 | null): void
  setDebug(on: boolean): void
  stats(): HairStats
  dispose(): void
}

type FbSaved = { bone: string; shape: 'sphere' | 'capsule'; a: number[]; b?: number[]; r: number }

const nameOf = (o: THREE.Object3D): string => (o.userData?.name as string | undefined) ?? o.name
const maxScale = (o: THREE.Object3D) => {
  const s = o.getWorldScale(new THREE.Vector3())
  return Math.max(s.x, s.y, s.z)
}
const stem = (n: string) => n.split('$')[0]
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n))

/** Preorder index of a subtree: original node name -> first node, plus the sanitized and pre-`$` fallbacks. */
function indexOf(top: THREE.Object3D) {
  const exact = new Map<string, THREE.Object3D>()
  const san = new Map<string, THREE.Object3D>()
  const pre = new Map<string, THREE.Object3D[]>()
  top.traverse((o) => {
    if (o === top) return
    const n = nameOf(o)
    if (!exact.has(n)) exact.set(n, o)
    if (!san.has(o.name)) san.set(o.name, o)
    if (n.includes('$')) {
      const k = stem(n)
      const l = pre.get(k)
      if (l) l.push(o)
      else pre.set(k, [o])
    }
  })
  return {
    find(name: string): THREE.Object3D | null {
      const hit = exact.get(name) ?? san.get(THREE.PropertyBinding.sanitizeNodeName(name))
      if (hit) return hit
      const l = pre.get(stem(name))
      return l && l.length === 1 ? l[0] : null
    },
  }
}

export function createHair(root: THREE.Object3D, json: PbJson | null, opts: { scene?: THREE.Scene } = {}): Hair {
  root.updateMatrixWorld(true)
  const idx = indexOf(root)
  const findBone = (name: string, path?: string): THREE.Object3D | null => {
    if (path) {
      let cur: THREE.Object3D | undefined = root
      for (const seg of path.split('/')) {
        if (!seg) continue
        const k: THREE.Object3D | undefined = cur?.children.find((c) => (nameOf(c) === seg || stem(nameOf(c)) === stem(seg)))
        cur = k
        if (!cur) break
      }
      if (cur && cur !== root) return cur
    }
    return idx.find(name)
  }
  const hum = (root.userData.humanoid ?? {}) as Record<string, string>
  const humBone = (key: string | undefined) => (key && hum[key] ? findBone(hum[key]) : null)

  // ---- 1. chains (json, or the by-name fallback) ----
  type Ch = { ch: PbChain; node: THREE.Object3D; set: Set<THREE.Object3D> }
  const missing: string[] = []
  const fromJson = (j: PbJson): Ch[] => {
    const out: Ch[] = []
    for (const ch of j.chains) {
      // soft-body jiggle of thighs / calves / belly and the hip-side bones: on this skeleton they bend the legs out of shape under the clips, so they stay rigid
      if (/pudding/i.test(ch.name + ch.root + ch.path) || /^Hips_[LR]$/.test(ch.root)) continue
      const node = findBone(ch.root, ch.path)
      if (!node) {
        missing.push(ch.name || ch.root)
        continue
      }
      const sub = indexOf(node)
      const skip = new Set(ch.ignore ?? [])
      const set = new Set<THREE.Object3D>([node])
      for (const b of ch.bones) {
        if (skip.has(b)) continue
        const o = sub.find(b)
        if (o) set.add(o)
      }
      for (const b of skip) {
        const o = sub.find(b)
        if (o) set.delete(o)
      }
      out.push({ ch, node, set })
    }
    return out
  }
  const fromFallback = (): Ch[] => {
    const out: Ch[] = []
    const visit = (o: THREE.Object3D) => {
      const n = nameOf(o)
      const rule = FALLBACK_RULES.find((r) => r.re.test(n))
      if (rule) {
        const set = new Set<THREE.Object3D>()
        o.traverse((c) => void set.add(c))
        out.push({ ch: { name: n, root: n, endpoint: null, bones: [], ...FALLBACK_PRESETS[rule.preset] }, node: o, set })
        return // never nest chains
      }
      o.children.forEach(visit)
    }
    visit(root)
    return out
  }
  let source: HairStats['source'] = 'fallback'
  let chains: Ch[] = []
  if (json) {
    chains = fromJson(json)
    if (missing.length * 2 > json.chains.length) {
      console.warn('[mascot] physbones.json does not match the model, using fallback')
      missing.length = 0
      chains = []
    } else source = 'physbones.json'
  }
  if (source === 'fallback') chains = fromFallback()

  // ---- 2. rest pose (a clone inherits it through userData, so a twin created mid-motion starts at rest) ----
  const rest = (root.userData.hairRest ?? null) as Record<string, number[]> | null
  const saveRest: Record<string, number[]> = {}
  for (const c of chains)
    for (const b of c.set) {
      const n = nameOf(b)
      if (rest && rest[n]) b.quaternion.fromArray(rest[n])
      else saveRest[n] = b.quaternion.toArray()
    }
  if (!rest) root.userData.hairRest = saveRest
  root.updateMatrixWorld(true)

  // ---- 3. colliders (bone-local spheres and capsules, planes; world position worked out once per step) ----
  type Col = { bone: THREE.Object3D; kind: 'sphere' | 'capsule' | 'plane'; a: THREE.Vector3; b: THREE.Vector3; r: number; inside: boolean; wa: THREE.Vector3; wb: THREE.Vector3; lite: boolean }
  const headBone = humBone('Head')
  const liteHost = new Set<THREE.Object3D | null>([headBone, humBone('Neck')])
  const cols = new Map<string, Col>()
  const v3 = (a: ArrayLike<number>) => new THREE.Vector3(a[0], a[1], a[2])
  const addCol = (id: string, bone: THREE.Object3D, kind: Col['kind'], a: THREE.Vector3, b: THREE.Vector3, r: number, inside = false) =>
    cols.set(id, { bone, kind, a, b, r, inside, wa: new THREE.Vector3(), wb: new THREE.Vector3(), lite: source === 'fallback' ? LITE_COLLIDERS.includes(id) : liteHost.has(bone) })
  if (source === 'physbones.json' && json) {
    const used = new Set<string>()
    for (const c of chains) if (c.ch.allowCollision !== false) c.ch.colliders.forEach((id) => used.add(id))
    for (const id of used) {
      const pc: PbCollider | undefined = json.colliders.find((c) => c.id === id)
      const bone = pc ? findBone(pc.bone, pc.bonePath) : null
      if (!pc || !bone) continue
      const r = pc.radius * maxScale(bone)
      const o = v3(u2g(pc.position))
      if (pc.shape === 'sphere') addCol(id, bone, 'sphere', o, o, r, !!pc.insideBounds)
      else if (pc.shape === 'capsule') {
        const e = capsuleEnds(pc)
        addCol(id, bone, 'capsule', v3(e.a), v3(e.b), r, !!pc.insideBounds)
      } else if (pc.shape === 'plane') addCol(id, bone, 'plane', o, v3(planeNormal(pc)), 0)
      else console.warn(`[mascot] physbones.json: unknown collider shape "${pc.shape}" (${id}), skipped`)
    }
  } else {
    // fallback: defined in world axes at rest pose, stored in userData so a clone gets the very same local values
    const saved = (root.userData.hairCol ?? null) as Record<string, FbSaved> | null
    const toSave: Record<string, FbSaved> = {}
    const _p = new THREE.Vector3()
    for (const f of FALLBACK_COLLIDERS) {
      let s = saved?.[f.id]
      let bone: THREE.Object3D | null = null
      if (s) bone = findBone(s.bone)
      else {
        bone = humBone(f.bone) ?? humBone(f.alt)
        if (!bone) continue
        const P = bone.getWorldPosition(new THREE.Vector3())
        const a = bone.worldToLocal(_p.copy(P).add(v3(f.a)).clone())
        let b: THREE.Vector3 | undefined
        if (f.shape === 'capsule') {
          const wb = f.toBone ? humBone(f.toBone)?.getWorldPosition(new THREE.Vector3()) : P.clone().add(v3(f.b ?? [0, 0, 0]))
          if (!wb) continue
          b = bone.worldToLocal(wb)
        }
        s = { bone: nameOf(bone), shape: f.shape, a: a.toArray(), b: b?.toArray(), r: f.r }
        toSave[f.id] = s
      }
      if (bone) addCol(f.id, bone, s.shape, v3(s.a), v3(s.b ?? s.a), s.r)
    }
    if (!saved) root.userData.hairCol = toSave
  }

  // ---- 4. joints ----
  type Joint = {
    bone: THREE.Object3D; q0: THREE.Quaternion; m0: THREE.Matrix4 // rest pose
    tail: THREE.Vector3; axis: THREE.Vector3 // child end, bone space, and its direction
    cur: THREE.Vector3; prev: THREE.Vector3 // tail in the world now and one step ago
    b: JointBase; cols: Col[]; lite: Col[]; chain: number; phase: number; depth: number
  }
  const joints: Joint[] = []
  const byBone = new Map<THREE.Object3D, Joint>()
  const chainRoots: { node: THREE.Object3D; last: THREE.Vector3; move: THREE.Vector3 }[] = []
  chains.forEach((c, ci) => {
    const mine = c.ch.allowCollision === false ? [] : c.ch.colliders.map((id) => cols.get(id)).filter((x): x is Col => !!x)
    const lite = mine.filter((x) => x.lite)
    chainRoots.push({ node: c.node, last: new THREE.Vector3(), move: new THREE.Vector3() })
    const eligible = (o: THREE.Object3D) => o.children.filter((k) => c.set.has(k))
    let maxD = 1
    const depth = new Map<THREE.Object3D, number>()
    const measure = (o: THREE.Object3D, d: number) => { depth.set(o, d); maxD = Math.max(maxD, d); eligible(o).forEach((k) => measure(k, d + 1)) }
    measure(c.node, 0)
    const scale = maxScale(c.node)
    const mc = source === 'fallback' ? 'Ignore' : c.ch.multiChild ?? 'Ignore'
    const at = c.node.getWorldPosition(new THREE.Vector3())
    const walk = (o: THREE.Object3D) => {
      const kids = eligible(o)
      if (o !== c.node) {
        let tail: THREE.Vector3 | null = null
        if (kids.length === 1) tail = kids[0].position.clone()
        else if (kids.length > 1) {
          if (mc === 'First') tail = kids[0].position.clone()
          else if (mc === 'Average') tail = kids.reduce((s, k) => s.add(k.position), new THREE.Vector3()).divideScalar(kids.length)
        } else if (source === 'physbones.json') {
          if (c.ch.endpoint) tail = v3(u2g(c.ch.endpoint))
        } else if (!nameOf(o).endsWith('_end')) tail = o.position.clone().applyQuaternion(o.quaternion.clone().invert()).multiplyScalar(0.7)
        if (tail && tail.lengthSq() > 1e-12 && !byBone.has(o)) {
          o.updateMatrix()
          const d = (depth.get(o) ?? 0) / maxD
          const j: Joint = { bone: o, q0: o.quaternion.clone(), m0: o.matrix.clone(), tail, axis: tail.clone().normalize(), cur: new THREE.Vector3(), prev: new THREE.Vector3(), b: jointBase(c.ch, d, scale), cols: mine, lite, chain: ci, phase: at.x * 9 + at.y * 5 + at.z * 7 - d * 1.6, depth: d }
          joints.push(j)
          byBone.set(o, j)
        }
      }
      kids.forEach(walk)
    }
    walk(c.node)
  })
  // what has to be up to date before the springs: every bone above a joint or a collider. In tree order, split at the first joint
  const needed = new Set<THREE.Object3D>()
  const above = (o: THREE.Object3D | null) => { for (; o && !needed.has(o); o = o.parent) needed.add(o) }
  joints.forEach((j) => above(j.bone))
  cols.forEach((c) => above(c.bone))
  chainRoots.forEach((c) => above(c.node))
  const still: THREE.Object3D[] = []
  const order: (Joint | THREE.Object3D)[] = []
  const sortTree = (o: THREE.Object3D, under: boolean) => {
    if (!needed.has(o)) return
    const j = byBone.get(o)
    if (j || under) order.push(j ?? o)
    else still.push(o)
    for (const k of o.children) sortTree(k, under || !!j)
  }
  sortTree(root, false)
  const isJoint = (x: Joint | THREE.Object3D): x is Joint => (x as Joint).b !== undefined

  // ---- state ----
  let qOn = true // quality gate (setEnabled)
  let eff = true // qOn && tune.on, as last applied
  let detail: 'full' | 'lite' = 'full'
  const tune: HairTune = { ...HAIR_TUNE_DEFAULT }
  let time = 0
  let lastH = 1 / 60
  let resets = 0
  let steps = 0
  const ext = new THREE.Vector3()
  const extTarget = new THREE.Vector3()
  const headQ = new THREE.Quaternion()
  const prevHeadQ = new THREE.Quaternion()
  let hasHead = false
  const _f = new THREE.Vector3()
  const _h = new THREE.Vector3()
  const _t = new THREE.Vector3()
  const _n = new THREE.Vector3()
  const _d = new THREE.Vector3()
  const _r = new THREE.Vector3()
  const _m = new THREE.Matrix4()
  const _q = new THREE.Quaternion()

  const place = (o: THREE.Object3D) => {
    if (o.matrixAutoUpdate) o.updateMatrix()
    if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix)
    else o.matrixWorld.copy(o.matrix)
  }
  const placeCols = () => {
    for (const c of cols.values()) {
      c.wa.copy(c.a).applyMatrix4(c.bone.matrixWorld)
      if (c.kind === 'plane') c.wb.copy(c.b).transformDirection(c.bone.matrixWorld)
      else c.wb.copy(c.b).applyMatrix4(c.bone.matrixWorld)
    }
  }
  /** Pushes `p` (a tail of radius `r`) out of every collider. */
  const collide = (p: THREE.Vector3, r: number, list: Col[]): boolean => {
    let hit = false
    for (const c of list) {
      let gap: number
      if (c.kind === 'plane') {
        _n.copy(c.wb)
        gap = _d.subVectors(p, c.wa).dot(_n) - r
      } else {
        _d.copy(c.wa)
        if (c.kind === 'capsule') {
          _r.subVectors(c.wb, c.wa)
          const l2 = _r.lengthSq()
          if (l2 > 1e-12) _d.addScaledVector(_r, clamp((_n.subVectors(p, c.wa).dot(_r)) / l2, 0, 1))
        }
        _n.subVectors(p, _d)
        const len = _n.length()
        if (len < 1e-9) continue
        _n.divideScalar(len)
        gap = c.inside ? c.r - r - len : len - c.r - r
        if (c.inside) _n.negate()
      }
      if (gap < 0) { p.addScaledVector(_n, -gap); hit = true }
    }
    return hit
  }

  const reset = () => {
    for (const j of joints) j.bone.quaternion.copy(j.q0)
    root.updateMatrixWorld(true)
    for (const j of joints) {
      j.cur.copy(j.tail).applyMatrix4(j.bone.matrixWorld)
      j.prev.copy(j.cur)
    }
    for (const c of chainRoots) c.last.setFromMatrixPosition(c.node.matrixWorld)
    ext.set(0, 0, 0)
    hasHead = false
    resets++
  }
  const sync = () => {
    const now = qOn && tune.on
    if (now !== eff) {
      eff = now
      reset()
    }
  }

  const step = (h: number, share: number) => {
    const carry = h / lastH // the step length may change from frame to frame: the speed must not
    lastH = h
    const wx = ext.x, wy = ext.y, wz = ext.z
    for (const o of order) {
      if (!isJoint(o)) { place(o); continue }
      const j = o
      const b = j.b
      const bone = j.bone
      const pw = bone.parent ? bone.parent.matrixWorld : root.matrixWorld
      _m.multiplyMatrices(pw, j.m0) // where the animation alone would put it
      _h.setFromMatrixPosition(_m)
      _t.copy(j.tail).applyMatrix4(_m)
      const L = _t.distanceTo(_h)
      if (L < 1e-7) { place(bone); continue }
      // "immobile" bones (VRChat) travel with their root instead of trailing behind it
      if (b.immobile > 0) { const mv = chainRoots[j.chain].move; j.cur.addScaledVector(mv, b.immobile * share); j.prev.addScaledVector(mv, b.immobile * share) }
      const w = b.omega * Math.sqrt(tune.stiffness)
      const keep = Math.exp(-2 * clamp(b.zeta * tune.drag, 0.02, 1.2) * w * h) * carry
      const k = Math.min(w * w * h * h, 0.9)
      // steady forces, as a share of the bone's length: the hair rests exactly where it used to, only the way there changed
      const f = L / (b.stiffness * tune.stiffness)
      const free = 1 - b.immobile
      const g = time * 1.15 + j.phase * 0.55
      const gust = 0.35 + 0.65 * Math.max(0, Math.sin(time * 0.37 + j.phase * 0.12)) // calm, then a breath of wind
      const wd = tune.wind * free * gust * (0.35 + 0.95 * j.depth)
      _f.set(wd * (0.5 * Math.sin(g) + 0.22 * Math.sin(g * 2.3 + 1.7)) + wx * free, wd * 0.12 * Math.sin(g * 1.7) + wy * free - b.gravitySign * b.gravityPower * tune.gravity, wd * (0.3 * Math.sin(g * 1.3 + 0.4) + 0.15) + wz * free)
      _n.subVectors(j.cur, j.prev).multiplyScalar(keep)
      j.prev.copy(j.cur)
      j.cur.add(_n).addScaledVector(_d.subVectors(_t, j.prev), k).addScaledVector(_f, k * f)
      // back to its length, inside its cone, out of the body
      _t.sub(_h).divideScalar(L)
      const hold = () => {
        _d.subVectors(j.cur, _h).normalize()
        if (b.maxAngle > 0) {
          const a = _d.angleTo(_t)
          if (a > b.maxAngle) { _q.setFromUnitVectors(_t, _d); _d.copy(_t).applyQuaternion(_r4.identity().slerp(_q, b.maxAngle / a)) }
        }
        j.cur.copy(_h).addScaledVector(_d, L)
      }
      hold()
      const list = detail === 'lite' ? j.lite : j.cols
      if (list.length && collide(j.cur, b.hitRadius * tune.radius, list)) hold()
      // direction -> rotation. The transposed 3x3 is the inverse here (uniform scale): no matrix inversion
      const e = _m.elements
      _n.subVectors(j.cur, _h)
      _d.set(e[0] * _n.x + e[1] * _n.y + e[2] * _n.z, e[4] * _n.x + e[5] * _n.y + e[6] * _n.z, e[8] * _n.x + e[9] * _n.y + e[10] * _n.z).normalize()
      bone.quaternion.setFromUnitVectors(j.axis, _d).premultiply(j.q0)
      bone.updateMatrix()
      bone.matrixWorld.multiplyMatrices(pw, bone.matrix)
    }
  }
  const _r4 = new THREE.Quaternion()

  const update = (dt: number) => {
    if (!eff || !(dt > 0) || !joints.length) return
    if (dt > 0.25) {
      reset() // woke up from a hidden tab or a parked stage: never simulate the gap
      return
    }
    for (const o of still) place(o)
    if (headBone) {
      headBone.getWorldQuaternion(headQ)
      if (hasHead && 2 * Math.acos(Math.min(1, Math.abs(headQ.dot(prevHeadQ)))) > (40 * Math.PI) / 180) {
        reset() // hard cut of a clip, held pose, scrubbing
        return
      }
      prevHeadQ.copy(headQ)
      hasHead = true
    }
    placeCols()
    for (const c of chainRoots) { _h.setFromMatrixPosition(c.node.matrixWorld); c.move.subVectors(_h, c.last); c.last.copy(_h) }
    ext.addScaledVector(_f.copy(extTarget).sub(ext), 1 - Math.exp(-dt / 0.12))
    const n = clamp(Math.ceil(dt * 60 - 0.2), 1, 4)
    for (let k = 0; k < n; k++) { time += dt / n; step(dt / n, 1 / n) }
    steps += n
  }

  // ---- helpers (dev only) ----
  let debug: THREE.Object3D[] = []
  const setDebug = (on: boolean) => {
    if (process.env.NODE_ENV === 'production' || !opts.scene) return
    for (const d of debug) d.removeFromParent()
    debug = []
    if (!on) return
    for (const c of cols.values()) {
      if (c.kind === 'plane') continue
      for (const p of c.kind === 'capsule' ? [c.a, c.b] : [c.a]) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(c.r / maxScale(c.bone), 12, 8), new THREE.MeshBasicMaterial({ wireframe: true, color: 0x33ff99, depthTest: false }))
        m.position.copy(p)
        c.bone.add(m)
        debug.push(m)
      }
    }
    for (const j of joints) {
      const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), j.tail]), new THREE.LineBasicMaterial({ color: 0xffee33, depthTest: false }))
      j.bone.add(l)
      debug.push(l)
    }
  }

  // the outfit's VRChat constraints (sleeves, collar, skirt roots follow the body): before the springs read the bones
  const cons = json?.constraints?.length ? createConstraints(root, json.constraints, findBone) : null
  reset()
  resets = 0
  return {
    update(dt) {
      cons?.update()
      update(dt)
    },
    reset,
    setEnabled(on) {
      qOn = on
      sync()
    },
    setDetail(d) {
      detail = d
    },
    setTune(t) {
      for (const k of ['stiffness', 'gravity', 'drag', 'wind', 'radius'] as const) {
        const v = t[k]
        if (typeof v === 'number' && Number.isFinite(v)) tune[k] = clamp(v, TUNE_RANGE[k][0], TUNE_RANGE[k][1])
      }
      if (typeof t.on === 'boolean') tune.on = t.on
      sync()
    },
    getTune: () => ({ ...tune }),
    setExternal(v) {
      if (v) extTarget.copy(v)
      else extTarget.set(0, 0, 0)
    },
    setDebug,
    stats: () => ({ enabled: eff, detail, source, chains: chains.length, joints: joints.length, colliders: cols.size, missing: [...missing], resets, steps }),
    dispose() {
      setDebug(false)
      reset()
    },
  }
}
