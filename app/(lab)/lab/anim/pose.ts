import * as THREE from 'three'
import { FINGER, parentOf, mirrorName, keyCurve, setKey, smoothstep, limbOf, bonePos, solveTwoBone, solveLook, headForward, relaxedRel, POLE_ARM, POLE_LEG, qOf, type Keys, type BoneKeys, type Rest } from './edit'

// Pose retouching on top of the per-bone key system (no new file format): everything here only reads / writes `Keys`.
// A key is a WORLD rotation applied on top of the clip («pre» = the clip with every other edit but the keys). To make a bone end up with a wanted
// final world rotation W we solve the key value that gives exactly W (solveKey), taking into account the other keys that act on the same bone
// (the keys of its ancestors with «acompañan los hijos», applied after or before it). A pose is stored as LOCAL rotations (relative to the parent bone),
// so a pasted hand-on-hip still sits on the hip when the torso is tilted.

const DEG = Math.PI / 180
const EU = new THREE.Euler()

export type Quat4 = [number, number, number, number]
export type Pose = Record<string, Quat4>
export type Q1 = Record<string, THREE.Quaternion>

// ---------------------------------------------------------------- groups
export type Group = 'all' | 'torso' | 'arms' | 'legs' | 'head' | 'hands'
export const GROUPS: ReadonlyArray<readonly [Group, string]> = [['all', 'Todo el cuerpo'], ['torso', 'Tronco'], ['arms', 'Brazos'], ['legs', 'Piernas'], ['head', 'Cabeza'], ['hands', 'Manos y dedos']]
export function inGroup(g: Group, b: string): boolean {
  switch (g) {
    case 'all': return true
    case 'torso': return /^(Hips|Spine|Chest|UpperChest)$/.test(b)
    case 'arms': return /^(Left|Right)(Shoulder|UpperArm|LowerArm)$/.test(b)
    case 'legs': return /^(Left|Right)(UpperLeg|LowerLeg|Foot|Toes)$/.test(b)
    case 'head': return /^(Neck|Head|Jaw|LeftEye|RightEye)$/.test(b)
    case 'hands': return /^(Left|Right)Hand$/.test(b) || FINGER.test(b)
  }
}

// ---------------------------------------------------------------- skeleton topology + single-frame evaluation
export type Topo = { order: string[]; parent: Record<string, string | null>; desc: Record<string, string[]> }
/** Parents-first order, parent and descendants of every bone present in the clip. */
export function topo(names: string[]): Topo {
  const set = new Set(names)
  const has = (n: string) => set.has(n)
  const parent: Record<string, string | null> = {}
  const depth: Record<string, number> = {}
  const desc: Record<string, string[]> = {}
  for (const n of names) {
    const p = parentOf(n, has)
    parent[n] = p && set.has(p) ? p : null
    desc[n] = []
  }
  for (const n of names) {
    let d = 0
    for (let p = parent[n]; p; p = parent[p]) {
      d++
      desc[p].push(n)
    }
    depth[n] = d
  }
  return { order: [...names].sort((a, b) => depth[a] - depth[b]), parent, desc }
}
/** World deltas of every bone at one frame of a clip's q arrays. */
export function baseAt(q: Record<string, number[]>, f: number): Q1 {
  const out: Q1 = {}
  for (const k in q) out[k] = qOf(q[k], f, new THREE.Quaternion())
  return out
}
function rotAt(b: BoneKeys, f: number, out: THREE.Quaternion) {
  const v = keyCurve(b.k)(f, [0, 0, 0])
  return out.setFromEuler(EU.set(v[0] * DEG, v[1] * DEG, v[2] * DEG, 'XYZ'))
}
/** Same as applyKeys for a single frame: base pose + keys (in the same order, premultiplied). `skip` leaves out the own rotation of that bone's key. */
export function poseAt(base: Q1, T: Topo, keys: Keys | undefined, f: number, skip?: string): Q1 {
  const out: Q1 = {}
  for (const k in base) out[k] = base[k].clone()
  if (!keys) return out
  const R = new THREE.Quaternion()
  for (const [bone, b] of Object.entries(keys)) {
    if (!b.k.length || !out[bone] || bone === skip) continue
    rotAt(b, f, R)
    for (const t of b.follow ? [bone, ...(T.desc[bone] ?? [])] : [bone]) if (out[t]) out[t].premultiply(R).normalize()
  }
  return out
}
/** Product of the rotations of the keys applied AFTER `bone`'s own entry that also move it (keys of its ancestors that carry their children). */
function afterRot(keys: Keys, T: Topo, bone: string, f: number): THREE.Quaternion {
  const A = new THREE.Quaternion()
  const R = new THREE.Quaternion()
  let passed = false
  for (const [b, bk] of Object.entries(keys)) {
    if (b === bone) {
      passed = true
      continue
    }
    if (!passed || !bk.k.length || !bk.follow || !T.desc[b]?.includes(bone)) continue
    A.premultiply(rotAt(bk, f, R))
  }
  return A
}
/** Key on `bone` at frame `f` so that its final world delta is exactly W (given the clip pose `base` and the other keys). */
export function solveKey(base: Q1, T: Topo, keys: Keys | undefined, bone: string, f: number, W: THREE.Quaternion): Keys {
  const X0 = poseAt(base, T, keys, f, bone)[bone]
  const A = keys ? afterRot(keys, T, bone, f) : new THREE.Quaternion()
  const K = A.clone().invert().multiply(W.clone().multiply(X0.clone().invert())).multiply(A).normalize()
  EU.setFromQuaternion(K, 'XYZ')
  return setKey(keys, bone, f, [EU.x / DEG, EU.y / DEG, EU.z / DEG])
}

// ---------------------------------------------------------------- poses (local rotations)
const angleDeg = (a: THREE.Quaternion, b: THREE.Quaternion) => a.angleTo(b) / DEG
/** Local rotation (relative to the parent) of each bone, from a world pose. Hips and bones with no parent keep their world rotation. */
export function poseOf(final: Q1, T: Topo, bones?: string[]): Pose {
  const pose: Pose = {}
  for (const b of bones ?? Object.keys(final)) {
    if (!final[b]) continue
    const p = T.parent[b]
    const l = p ? final[p].clone().invert().multiply(final[b]) : final[b].clone()
    if (l.w < 0) l.set(-l.x, -l.y, -l.z, -l.w)
    pose[b] = [l.x, l.y, l.z, l.w]
  }
  return pose
}
/** Mirror across the body's left/right plane (the same x -> -x reflection as BoneEdit.mirror): the rotation about y and z turns the other way. */
export const mirrorQ = (q: Quat4): Quat4 => [q[0], -q[1], -q[2], q[3]]
/** The pose of the `from` side, mirrored and renamed to the opposite side (bones with no side are left out). */
export function mirrorPose(p: Pose, from: 'Left' | 'Right'): Pose {
  const out: Pose = {}
  for (const [b, q] of Object.entries(p)) {
    if (!b.startsWith(from)) continue
    const m = mirrorName(b)
    if (m) out[m] = mirrorQ(q)
  }
  return out
}
/** Writes the pose at frame f (parents first, so a child lands where it should after its parent moved). Bones already within 0.02° are not touched. */
export function writePose(base: Q1, T: Topo, keys: Keys | undefined, f: number, pose: Pose, allow: (b: string) => boolean = () => true): { keys: Keys | undefined; changed: string[] } {
  const changed: string[] = []
  let cur = poseAt(base, T, keys, f)
  const L = new THREE.Quaternion()
  for (const b of T.order) {
    const q = pose[b]
    if (!q || !allow(b) || !cur[b]) continue
    L.set(q[0], q[1], q[2], q[3])
    const p = T.parent[b]
    const W = p ? cur[p].clone().multiply(L) : L.clone()
    if (angleDeg(cur[b], W) < 0.02) continue
    keys = solveKey(base, T, keys, b, f, W)
    cur = poseAt(base, T, keys, f)
    changed.push(b)
  }
  return { keys, changed }
}

// ---------------------------------------------------------------- influence range
/** For every bone with a key at frame f: key of "no correction" `fade` frames before and after (unless the bone already has keys there), so the retouch stays local. */
export function addZone(keys: Keys | undefined, bones: string[], f: number, frames: number, fade: number): Keys | undefined {
  if (!keys || fade < 1) return keys
  for (const b of bones) {
    if (!keys[b]?.k.some((k) => k.f === f) || keys[b].perm) continue // a whole-clip key has nothing to fade
    const l = Math.max(0, f - fade)
    if (l < f && !keys[b].k.some((k) => k.f >= l && k.f < f)) keys = setKey(keys, b, l, [0, 0, 0])
    const r = Math.min(frames - 1, f + fade)
    if (r > f && !keys[b].k.some((k) => k.f > f && k.f <= r)) keys = setKey(keys, b, r, [0, 0, 0])
  }
  return keys
}

// ---------------------------------------------------------------- hold the pose of frame A over A..B
/**
 * Fixes `bones` to their pose at frame `a` for every frame up to `b`, with a smooth fade in (`fi` frames before A) and out (`fo` frames after B).
 * 'local': the pose relative to the parent bone is held (the bone moves with the body) · 'world': its world rotation is held.
 * A key is written on every frame of the range (the clip's own motion has to be cancelled frame by frame) and one "no change" key just outside the fades.
 */
export function holdKeys(preQ: Record<string, number[]>, frames: number, keys: Keys | undefined, a: number, b: number, bones: string[], o: { fi: number; fo: number; space: 'local' | 'world' }): Keys | undefined {
  const names = Object.keys(preQ)
  const T = topo(names)
  const sel = T.order.filter((x) => bones.includes(x))
  if (!sel.length || b < a) return keys
  const keys0 = keys // the clip as it is now: what every frame fades from / back to
  const ref = poseAt(baseAt(preQ, a), T, keys, a)
  const local = poseOf(ref, T, sel)
  const L = new THREE.Quaternion()
  const lo = Math.max(0, a - o.fi - 1)
  const hi = Math.min(frames - 1, b + o.fo + 1)
  for (let t = lo; t <= hi; t++) {
    const w = t < a ? smoothstep((t - (a - o.fi - 1)) / (o.fi + 1)) : t <= b ? 1 : smoothstep((b + o.fo + 1 - t) / (o.fo + 1))
    const base = baseAt(preQ, t)
    const nat = poseAt(base, T, keys0, t)
    let cur = poseAt(base, T, keys, t)
    for (const bone of sel) {
      let W: THREE.Quaternion
      if (o.space === 'world') W = ref[bone].clone()
      else {
        const q = local[bone]
        L.set(q[0], q[1], q[2], q[3])
        const p = T.parent[bone]
        W = p ? cur[p].clone().multiply(L) : L.clone()
      }
      if (nat[bone].dot(W) < 0) W.set(-W.x, -W.y, -W.z, -W.w)
      const Wb = nat[bone].clone().slerp(W, w)
      if (angleDeg(cur[bone], Wb) < 0.005 && !keys?.[bone]?.k.some((k) => k.f === t) && w > 0) continue
      keys = solveKey(base, T, keys, bone, t, Wb)
      cur = poseAt(base, T, keys, t)
    }
  }
  return keys
}

// ---------------------------------------------------------------- IK drivers (hand / foot / look-at)
export type IkCtx = { rest: Rest; T: Topo; base: Q1; snap: Q1; keys0: Keys | undefined; f: number; hips: THREE.Vector3 }
/** Snapshot of the pose at frame f when a drag starts: every drag step solves from this (so the pole / orientation never drift while dragging). */
export function ikCtx(rest: Rest, preQ: Record<string, number[]>, preHips: number[] | undefined, keys: Keys | undefined, f: number): IkCtx {
  const T = topo(Object.keys(preQ))
  const base = baseAt(preQ, f)
  const hips = preHips && preHips.length > f * 3 + 2 ? new THREE.Vector3(preHips[f * 3], preHips[f * 3 + 1], preHips[f * 3 + 2]) : new THREE.Vector3(...(rest.Hips ?? [0, 0.788, 0]))
  return { rest, T, base, snap: poseAt(base, T, keys, f), keys0: keys, f, hips }
}
const posOf = (c: IkCtx, name: string) => bonePos(c.rest, (n) => !!c.snap[n], (n) => c.snap[n], c.hips, name)
export const wristPos = (c: IkCtx, side: 'Left' | 'Right', kind: 'arm' | 'leg') => {
  const l = limbOf(c.rest, side, kind)
  return l ? posOf(c, l.end) : null
}
/** Gaze point shown to the user: in front of the face. */
export function gazePoint(c: IkCtx, dist = 0.6): THREE.Vector3 | null {
  if (!c.snap.Head) return null
  return posOf(c, 'Head').add(headForward(c.rest).applyQuaternion(c.snap.Head).multiplyScalar(dist))
}
/** Arm or leg: puts the wrist / ankle at `target` (as near as it reaches). Writes keys on the two limb bones and the hand / foot at frame f. */
export function ikLimb(c: IkCtx, kind: 'arm' | 'leg', side: 'Left' | 'Right', target: THREE.Vector3, endWorld: boolean): { keys: Keys | undefined; bones: string[]; end: THREE.Vector3; clamped: boolean } | null {
  const limb = limbOf(c.rest, side, kind)
  if (!limb || !c.snap[limb.up] || !c.snap[limb.lo] || !c.snap[limb.end]) return null
  const root = posOf(c, limb.up)
  const elbow = root.clone().add(limb.o2.clone().applyQuaternion(c.snap[limb.up]))
  const r = solveTwoBone(limb, root, elbow, target, c.snap[limb.up], c.snap[limb.lo], kind === 'arm' ? POLE_ARM : POLE_LEG)
  const Wh = endWorld ? c.snap[limb.end].clone() : r.ds.clone().multiply(c.snap[limb.lo].clone().invert()).multiply(c.snap[limb.end])
  let keys = c.keys0
  for (const [bone, W] of [[limb.up, r.dt], [limb.lo, r.ds], [limb.end, Wh]] as const) keys = solveKey(c.base, c.T, keys, bone, c.f, W)
  return { keys, bones: [limb.up, limb.lo, limb.end], end: r.end, clamped: r.clamped }
}
/** Neck + head look at `target`. */
export function ikLook(c: IkCtx, target: THREE.Vector3): { keys: Keys | undefined; bones: string[]; err: number } | null {
  if (!c.snap.Head || !c.snap.Neck) return null
  const chest = c.T.parent.Neck
  const r = solveLook(posOf(c, 'Head'), target, headForward(c.rest).applyQuaternion(c.snap.Head), chest ? c.snap[chest] : new THREE.Quaternion(), c.snap.Neck, c.snap.Head)
  let keys = solveKey(c.base, c.T, c.keys0, 'Neck', c.f, r.dn)
  keys = solveKey(c.base, c.T, keys, 'Head', c.f, r.dh)
  return { keys, bones: ['Neck', 'Head'], err: r.err }
}

// ---------------------------------------------------------------- stored poses (this browser only, never exported with the clip)
export type Saved = { id: string; name: string; pose: Pose; t: number }
const LS = 'animlab.poses.v1'
const okQ = (q: unknown): q is Quat4 => Array.isArray(q) && q.length === 4 && q.every((v) => typeof v === 'number' && isFinite(v))
export function loadPoses(): Saved[] {
  try {
    const a = JSON.parse(localStorage.getItem(LS) ?? '[]')
    if (!Array.isArray(a)) return []
    return a.filter((s) => s && typeof s.id === 'string' && typeof s.name === 'string' && s.pose && Object.values(s.pose).every(okQ))
  } catch {
    return []
  }
}
export function storePoses(l: Saved[]) {
  try {
    localStorage.setItem(LS, JSON.stringify(l))
  } catch {
    /* private mode / quota: the poses just aren't kept */
  }
}
export const roundPose = (p: Pose): Pose => Object.fromEntries(Object.entries(p).map(([b, q]) => [b, q.map((v) => Math.round(v * 1e4) / 1e4) as Quat4]))

/** Ready-made poses built from the mascot's rest pose with the same helpers (IK / relaxed fingers). */
export function seedPoses(rest: Rest): { id: string; name: string; pose: Pose }[] {
  const q = (x: THREE.Quaternion): Quat4 => (x.w < 0 ? [-x.x, -x.y, -x.z, -x.w] : [x.x, x.y, x.z, x.w])
  const out: { id: string; name: string; pose: Pose }[] = []
  const I = new THREE.Quaternion()
  // arm from the rest pose to a wrist target: local rotations of UpperArm / LowerArm (the shoulder is at rest)
  const arm = (side: 'Left' | 'Right', target: THREE.Vector3, elbow: THREE.Vector3): Pose => {
    const l = limbOf(rest, side, 'arm')
    if (!l) return {}
    const root = new THREE.Vector3(...rest[l.up])
    const r = solveTwoBone(l, root, root.clone().add(elbow), target, I, I, POLE_ARM)
    return { [l.up]: q(r.dt), [l.lo]: q(r.dt.clone().invert().multiply(r.ds)) }
  }
  const sx = (side: 'Left' | 'Right') => Math.sign((rest[`${side}UpperArm`]?.[0] ?? 0) - (rest.Hips?.[0] ?? 0)) || (side === 'Left' ? 1 : -1)
  const down: Pose = {}
  const relaxed: Pose = {}
  for (const side of ['Left', 'Right'] as const) {
    const l = limbOf(rest, side, 'arm')
    if (!l) continue
    const root = new THREE.Vector3(...rest[l.up])
    Object.assign(down, arm(side, root.clone().add(new THREE.Vector3(sx(side) * 0.05, -(l.l1 + l.l2) * 0.985, 0.03)), new THREE.Vector3(sx(side) * 0.02, -l.l1, -0.2)))
    relaxed[`${side}Hand`] = [0, 0, 0, 1]
    for (const fg of ['Thumb', 'Index', 'Middle', 'Ring', 'Little'])
      for (const seg of ['Proximal', 'Intermediate', 'Distal']) {
        const k = `${side}${fg}${seg}`
        if (rest[k]) relaxed[k] = q(relaxedRel(side, fg, seg, new THREE.Quaternion()))
      }
  }
  if (Object.keys(relaxed).length) out.push({ id: 'seed-relaxed', name: 'Mano relajada', pose: relaxed })
  if (Object.keys(down).length) out.push({ id: 'seed-down', name: 'Brazos a los lados', pose: down })
  for (const side of ['Left', 'Right'] as const) {
    const l = limbOf(rest, side, 'arm')
    const leg = rest[`${side}UpperLeg`]
    if (!l || !leg || !rest.Hips) continue
    const s = sx(side)
    const target = new THREE.Vector3(leg[0] + s * 0.1, rest.Hips[1] + 0.1, rest.Hips[2] + 0.02)
    out.push({ id: `seed-hip-${side}`, name: `Mano ${side === 'Left' ? 'izquierda' : 'derecha'} en la cadera`, pose: { ...arm(side, target, new THREE.Vector3(s * 0.3, -0.05, -0.25)), [`${side}Hand`]: [0, 0, 0, 1] } })
  }
  return out
}
