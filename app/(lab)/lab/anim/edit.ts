import * as THREE from 'three'

// Pure editing + analysis of a baked mocap take (per-bone WORLD rotation deltas relative to the rest pose, site axes, Y up).
// Used by the /lab/anim studio. Positions are in the mascot's metres once a clip has been through buildEdited().

export const FPS = 30
export const FINGER = /Thumb|Index|Middle|Ring|Little/

export type Raw = {
  version?: number // 1 = straight from Unity (hips are the recorded position), 2 = edited (hips are final, mascot-space metres)
  fps: number
  frames: number
  hips?: number[]
  q: Record<string, number[]>
  /** Extra field written by the studio (ignored by the site): the per-bone keyframes already baked into q, so a saved clip can be reopened and keep being edited. */
  edit?: { keys?: Keys; under?: Record<string, number[]>; /** every studio setting of the clip + the baked take it came from: reopening rebuilds it from the source with the same settings */ params?: Partial<Edit> & { fingers?: number }; src?: string }
}
/** World position of each humanoid bone in the mascot's rest pose (site axes). */
export type Rest = Record<string, [number, number, number]>
export type LegFix = { knee: number; twistMax: number; plant: boolean; plantTol: number; ease: number; smooth: number; calm?: number; floorOn?: boolean; glue?: number /* 0..1: when BOTH feet rise off the floor the hips come down so they stay on it */; flat?: number /* 0..1: how flat the soles lie on the floor while planted */; floor?: number /* fake floor: metres the ankles stand above the real ground */ }
/** Manual orientation fix for one bone: a constant world-space rotation (degrees) on top of the clip. */
export type BoneEdit = { x: number; y: number; z: number; follow: boolean; mirror: boolean }
/** One keyframe: `f` = OUTPUT frame (after trim / loop); x,y,z = world rotation in degrees (Euler XYZ) applied on top of the clip at that frame. */
export type KeyFrame = { f: number; x: number; y: number; z: number }
/** Keyframes of one bone: smooth curve between keys, held before the first and after the last. `follow`: the children go along (like BoneEdit.follow). */
export type BoneKeys = { follow: boolean; k: KeyFrame[]; /** override: the keys REPLACE the clip's motion between the first and last key (the key pose is exactly what you set); outside they fade back to the clip over `fade` frames. Without it the keys are an offset on top of the clip. */ over?: boolean; fade?: number; /** permanent: the first key holds for the WHOLE clip (no start / end): a constant offset, or with `over` the exact pose all the time */ perm?: boolean }
export type Keys = Record<string, BoneKeys>
/** Finger joint limits: a finger only curls (and a little back); the capture's sideways spread / twist is cut back to these degrees. */
export type FingerFix = { on: boolean; spread: number; twist: number; back: number; curl: number }
export type Edit = {
  start: number
  end: number
  loop: boolean
  loopN: number
  smooth: number
  hips: 'keep' | 'lock' | 'detrend'
  hipsY: 'auto' | 'mean' | 'abs'
  /** 0..1: how much of the hips' tilt (forward/back and sideways) is taken out, keeping only the turn; the torso keeps its own pose. */
  hipsLevel?: number
  /** 0..1: same for the spine (Spine / Chest / UpperChest): takes out the bend, keeps the turn. */
  spineLevel?: number
  ground: 'auto' | 'on' | 'off'
  legs: LegFix
  bones: Record<string, BoneEdit>
  fingerFix: FingerFix
  /** Per-bone keyframes, applied last (after the foot IK). Optional: older edits have none. */
  keys?: Keys
  /** Fixes from the scanner («Revisar»), applied on top of everything (after the keys). Optional, never destructive: removing one gives the clip back as it was. */
  fixes?: Fix[]
  /** Playback speed multiplier (1 = as recorded) and an optional speed curve over the trimmed clip (u 0..1 -> multiplier); the clip is resampled. */
  speed?: number
  speedCurve?: SpeedKey[]
}
/** One point of the speed curve: `u` = position in the (trimmed) source clip, `v` = speed multiplier there. */
export type SpeedKey = { u: number; v: number }
/**
 * One automatic fix. Frame ranges are OUTPUT frames and `n` is the output length they were made for (a fix made for another length is skipped, shown as paused).
 * smooth / interp / push / clamp act on the world-delta quats; legs / loop only override Edit fields (see effEdit), so they never touch the original.
 */
export type Fix = {
  id: string
  kind: 'smooth' | 'interp' | 'push' | 'clamp' | 'legs' | 'loop'
  label: string
  /** Applied together by «Corregir todo lo seguro». */
  safe: boolean
  n: number
  bones: string[]
  f0: number
  f1: number
  r?: number // smooth: kernel radius
  fade?: number // smooth: frames of fade in / out around the range
  keys?: Keys // push: rotation keys that push the limb out of the body
  parent?: string // clamp: the parent bone of bones[0]
  mode?: 'hinge' | 'angle'
  axis?: [number, number, number]
  lo?: number // degrees
  hi?: number // degrees
  edit?: Partial<Pick<Edit, 'start' | 'end' | 'loop' | 'loopN'>> // loop
  legs?: Partial<LegFix> // legs
}
export const DEFAULT_LEGS: LegFix = { knee: 0, twistMax: 0, plant: false, plantTol: 0.035, ease: 3, smooth: 0 }
export const DEFAULT_EDIT: Edit = { start: 0, end: -1, loop: false, loopN: 10, smooth: 0, hips: 'lock', hipsY: 'auto', ground: 'auto', legs: { ...DEFAULT_LEGS }, bones: {}, fingerFix: { on: false, spread: 12, twist: 8, back: 12, curl: 100 } }
export const AUTO_LEGS: LegFix = { knee: 0.8, twistMax: 25, plant: true, plantTol: 0.035, ease: 6, smooth: 2 }

export const smoothstep = (x: number) => {
  const t = Math.max(0, Math.min(1, x))
  return t * t * (3 - 2 * t)
}
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
const DEG = Math.PI / 180

// ---------------------------------------------------------------- array helpers
function normQ(a: number[], o: number) {
  const l = Math.hypot(a[o], a[o + 1], a[o + 2], a[o + 3]) || 1
  for (let i = 0; i < 4; i++) a[o + i] /= l
}
export function smoothQ(a: number[], n: number, r: number): number[] {
  const out = new Array<number>(a.length)
  for (let f = 0; f < n; f++) {
    const s = [0, 0, 0, 0]
    for (let j = -r; j <= r; j++) {
      const jj = Math.min(n - 1, Math.max(0, f + j))
      const w = r + 1 - Math.abs(j)
      const dot = a[f * 4] * a[jj * 4] + a[f * 4 + 1] * a[jj * 4 + 1] + a[f * 4 + 2] * a[jj * 4 + 2] + a[f * 4 + 3] * a[jj * 4 + 3]
      const sg = dot < 0 ? -1 : 1
      for (let i = 0; i < 4; i++) s[i] += sg * w * a[jj * 4 + i]
    }
    for (let i = 0; i < 4; i++) out[f * 4 + i] = s[i]
    normQ(out, f * 4)
  }
  return out
}
function smoothV3(a: number[], n: number, r: number): number[] {
  const out = new Array<number>(a.length)
  for (let f = 0; f < n; f++)
    for (let c = 0; c < 3; c++) {
      let s = 0
      let t = 0
      for (let j = -r; j <= r; j++) {
        const w = r + 1 - Math.abs(j)
        s += a[Math.min(n - 1, Math.max(0, f + j)) * 3 + c] * w
        t += w
      }
      out[f * 3 + c] = s / t
    }
  return out
}

// ---------------------------------------------------------------- bones
const FING = /^(Left|Right)(Thumb|Index|Middle|Ring|Little)(Proximal|Intermediate|Distal)$/
/** Parent of a humanoid bone (only bones present in the clip count). */
export function parentOf(name: string, has: (n: string) => boolean): string | null {
  const chest = has('UpperChest') ? 'UpperChest' : 'Chest'
  if (name === 'Hips') return null
  if (name === 'Spine') return 'Hips'
  if (name === 'Chest') return 'Spine'
  if (name === 'UpperChest') return 'Chest'
  if (name === 'Neck') return chest
  if (name === 'Head') return 'Neck'
  if (name === 'Jaw' || /Eye$/.test(name)) return 'Head'
  let m = /^(Left|Right)(Shoulder|UpperLeg)$/.exec(name)
  if (m) return m[2] === 'Shoulder' ? chest : 'Hips'
  if ((m = /^(Left|Right)UpperArm$/.exec(name))) return has(m[1] + 'Shoulder') ? m[1] + 'Shoulder' : chest
  if ((m = /^(Left|Right)LowerArm$/.exec(name))) return m[1] + 'UpperArm'
  if ((m = /^(Left|Right)Hand$/.exec(name))) return m[1] + 'LowerArm'
  if ((m = /^(Left|Right)LowerLeg$/.exec(name))) return m[1] + 'UpperLeg'
  if ((m = /^(Left|Right)Foot$/.exec(name))) return m[1] + 'LowerLeg'
  if ((m = /^(Left|Right)Toes$/.exec(name))) return m[1] + 'Foot'
  if ((m = FING.exec(name))) return m[3] === 'Proximal' ? m[1] + 'Hand' : m[1] + m[2] + (m[3] === 'Intermediate' ? 'Proximal' : 'Intermediate')
  return null
}
export const mirrorName = (n: string) => (n.startsWith('Left') ? 'Right' + n.slice(4) : n.startsWith('Right') ? 'Left' + n.slice(5) : null)
export const isZero = (b: BoneEdit) => !b.x && !b.y && !b.z

// ---------------------------------------------------------------- per-bone keyframes
type Curve = (f: number, out: [number, number, number]) => [number, number, number]
/** Smooth curve through the keys (monotone cubic per component: no overshoot between keys), held outside the first / last key. */
export function keyCurve(k: KeyFrame[]): Curve {
  const ks = [...k].sort((a, b) => a.f - b.f)
  const m = ks.length
  const comps = ['x', 'y', 'z'] as const
  const tan = comps.map((c) => {
    const d: number[] = []
    for (let i = 0; i < m - 1; i++) d.push((ks[i + 1][c] - ks[i][c]) / Math.max(1e-9, ks[i + 1].f - ks[i].f))
    const t = new Array<number>(m).fill(0)
    for (let i = 1; i < m - 1; i++) {
      if (d[i - 1] * d[i] <= 0) continue
      const h0 = ks[i].f - ks[i - 1].f
      const h1 = ks[i + 1].f - ks[i].f
      const w1 = 2 * h1 + h0
      const w2 = h1 + 2 * h0
      t[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
    }
    return t
  })
  return (f, out) => {
    if (m === 0) return out.fill(0) as [number, number, number]
    if (f <= ks[0].f || m === 1) return ((out[0] = ks[0].x), (out[1] = ks[0].y), (out[2] = ks[0].z), out)
    if (f >= ks[m - 1].f) return ((out[0] = ks[m - 1].x), (out[1] = ks[m - 1].y), (out[2] = ks[m - 1].z), out)
    let i = 0
    while (f > ks[i + 1].f) i++
    const h = ks[i + 1].f - ks[i].f
    const u = (f - ks[i].f) / h
    const u2 = u * u
    const u3 = u2 * u
    const h00 = 2 * u3 - 3 * u2 + 1
    const h10 = u3 - 2 * u2 + u
    const h01 = -2 * u3 + 3 * u2
    const h11 = u3 - u2
    comps.forEach((c, j) => {
      out[j] = h00 * ks[i][c] + h10 * h * tan[j][i] + h01 * ks[i + 1][c] + h11 * h * tan[j][i + 1]
    })
    return out
  }
}
/** The key a permanent (whole-clip) bone uses: the one with the biggest change, so the zero «fade» anchors never win over the key you set. */
export const permKey = (k: KeyFrame[]): KeyFrame[] => (k.length < 2 ? k : [k.reduce((a, b) => (Math.abs(b.x) + Math.abs(b.y) + Math.abs(b.z) > Math.abs(a.x) + Math.abs(a.y) + Math.abs(a.z) ? b : a))])
/** Rotation (degrees) the keys of `bone` give at output frame `f` ([0,0,0] with no keys). */
export function keyAt(keys: Keys | undefined, bone: string, f: number): [number, number, number] {
  const b = keys?.[bone]
  return b && b.k.length ? keyCurve(b.perm ? permKey(b.k) : b.k)(f, [0, 0, 0]) : [0, 0, 0]
}
const wrap360 = (v: number, ref: number) => v + 360 * Math.round((ref - v) / 360)
/** New keys with a key on `bone` at frame `f` (replacing the one there). Angles are unwrapped next to the neighbouring key so the curve never spins the long way round. */
export function setKey(keys: Keys | undefined, bone: string, f: number, v: [number, number, number]): Keys {
  const cur = keys?.[bone]
  const others = cur?.perm ? [] : (cur?.k ?? []).filter((x) => x.f !== f) // permanent: the key you set IS the whole-clip value
  const near = others.length ? others.reduce((a, b) => (Math.abs(b.f - f) < Math.abs(a.f - f) ? b : a)) : null
  const [x, y, z] = near ? [wrap360(v[0], near.x), wrap360(v[1], near.y), wrap360(v[2], near.z)] : v
  const k = [...others, { f, x, y, z }].sort((a, b) => a.f - b.f)
  return { ...keys, [bone]: { ...cur, follow: cur?.follow ?? true, k } }
}
export function removeKey(keys: Keys | undefined, bone: string, f: number): Keys | undefined {
  const cur = keys?.[bone]
  if (!keys || !cur) return keys
  const out = { ...keys }
  const k = cur.k.filter((x) => x.f !== f)
  if (k.length) out[bone] = { ...cur, k }
  else delete out[bone]
  return out
}
/** Moves a key to another frame (ignored if that frame already has a key). */
export function moveKey(keys: Keys | undefined, bone: string, from: number, to: number): Keys | undefined {
  const cur = keys?.[bone]
  if (!keys || !cur || from === to || cur.k.some((x) => x.f === to)) return keys
  const k = cur.k.map((x) => (x.f === from ? { ...x, f: to } : x)).sort((a, b) => a.f - b.f)
  return { ...keys, [bone]: { ...cur, k } }
}
export const keyedBones = (keys: Keys | undefined) => Object.keys(keys ?? {}).filter((b) => keys![b].k.length > 0)
/** Bones an override key set rewrites (the keyed bone and, with `follow`, its descendants): their original tracks must be kept to take the keys out again. */
export function overTargets(q: Record<string, number[]>, keys: Keys): string[] {
  const has = (k: string) => !!q[k]
  const out = new Set<string>()
  for (const [bone, b] of Object.entries(keys)) {
    if (!b.over || !b.k.length || !has(bone)) continue
    out.add(bone)
    if (b.follow) for (const k of Object.keys(q)) for (let p = parentOf(k, has); p; p = parentOf(p, has)) if (p === bone) { out.add(k); break }
  }
  return [...out]
}
/** Override mode: the bone's final pose goes through the key poses and replaces the clip's own motion in between; outside the keys it blends back to the clip. */
function applyOver(q: Record<string, number[]>, n: number, bone: string, b: BoneKeys, targets: string[]) {
  const ks = b.perm ? permKey(b.k) : [...b.k].sort((a, c) => a.f - c.f)
  const m = ks.length
  const c0 = q[bone].slice()
  const eu = new THREE.Euler()
  const R = new THREE.Quaternion()
  const orig = new THREE.Quaternion()
  const t = new THREE.Quaternion()
  const x = new THREE.Quaternion()
  const tg = ks.map((k) => {
    const f = Math.max(0, Math.min(n - 1, Math.round(k.f)))
    eu.set(k.x * DEG, k.y * DEG, k.z * DEG, 'XYZ')
    return new THREE.Quaternion().setFromEuler(eu).multiply(qOf(c0, f, new THREE.Quaternion()))
  })
  const fade = Math.max(1, b.fade ?? 3)
  const first = ks[0].f
  const last = ks[m - 1].f
  for (let f = 0; f < n; f++) {
    qOf(c0, f, orig)
    let w = 1
    if (f <= first || m === 1) {
      t.copy(tg[0])
      if (f < first) w = smoothstep(Math.max(0, 1 - (first - f) / fade))
      else if (f > first) w = smoothstep(Math.max(0, 1 - (f - first) / fade))
    } else if (f >= last) {
      t.copy(tg[m - 1])
      w = smoothstep(Math.max(0, 1 - (f - last) / fade))
    } else {
      let i = 0
      while (f > ks[i + 1].f) i++
      const u = (f - ks[i].f) / Math.max(1e-9, ks[i + 1].f - ks[i].f)
      t.copy(tg[i]).slerp(tg[i + 1], 0.5 * (u + smoothstep(u)))
    }
    if (b.perm) w = 1
    if (w <= 0) continue
    t.slerp(orig, 1 - w) // t = blend(orig → target, w)
    R.copy(t).multiply(orig.clone().invert())
    for (const k of targets) {
      qOf(q[k], f, x)
      setQ(q[k], f, x.premultiply(R).normalize())
    }
  }
}
/** Applies the keys (or, with `inverse`, takes them back out exactly) on world-delta quats, in place. */
export function applyKeys(q: Record<string, number[]>, n: number, keys: Keys, inverse = false) {
  const has = (k: string) => !!q[k]
  const R = new THREE.Quaternion()
  const eu = new THREE.Euler()
  const cur = new THREE.Quaternion()
  const v: [number, number, number] = [0, 0, 0]
  const list = Object.entries(keys).filter(([bone, b]) => b.k.length > 0 && has(bone))
  if (inverse) list.reverse()
  for (const [bone, b] of list) {
    if (b.over && inverse) continue // an override can't be taken back out: the studio saves the original tracks next to it (see overTargets)
    const targets = [bone]
    if (b.follow) for (const k of Object.keys(q)) for (let p = parentOf(k, has); p; p = parentOf(p, has)) if (p === bone) { targets.push(k); break }
    if (b.over) {
      applyOver(q, n, bone, b, targets)
      continue
    }
    const curve = keyCurve(b.perm ? permKey(b.k) : b.k)
    for (let f = 0; f < n; f++) {
      curve(f, v)
      eu.set(v[0] * DEG, v[1] * DEG, v[2] * DEG, 'XYZ')
      R.setFromEuler(eu)
      if (inverse) R.invert()
      for (const k of targets) {
        qOf(q[k], f, cur)
        setQ(q[k], f, cur.premultiply(R).normalize())
      }
    }
  }
}

// ---------------------------------------------------------------- scanner fixes
/** The edit with the fixes that only override fields (loop trim, foot planting) merged in. */
export function effEdit(e: Edit): Edit {
  if (!e.fixes?.length) return e
  let r = e
  for (const f of e.fixes) {
    if (f.kind === 'loop' && f.edit) r = { ...r, ...f.edit }
    if (f.kind === 'legs' && f.legs) r = { ...r, legs: { ...r.legs, ...f.legs } }
  }
  return r
}
/** Applies the quaternion fixes in order, in place. */
export function applyFixes(q: Record<string, number[]>, n: number, fixes: Fix[]) {
  const a = new THREE.Quaternion()
  const b = new THREE.Quaternion()
  const pq = new THREE.Quaternion()
  const r = new THREE.Quaternion()
  const tw = new THREE.Quaternion()
  const id = new THREE.Quaternion()
  for (const fx of fixes) {
    if (fx.kind === 'loop' || fx.kind === 'legs' || fx.n !== n) continue
    if (fx.kind === 'push') {
      if (fx.keys) applyKeys(q, n, fx.keys)
      continue
    }
    const bones = fx.bones.filter((k) => q[k])
    if (fx.kind === 'smooth') {
      const rad = fx.r ?? 3
      const fade = fx.fade ?? rad
      for (const k of bones) {
        const sm = smoothQ(q[k], n, rad)
        for (let f = Math.max(0, fx.f0 - fade); f <= Math.min(n - 1, fx.f1 + fade); f++) {
          const w = smoothstep(Math.min((f - fx.f0 + fade + 1) / (fade + 1), (fx.f1 + fade - f + 1) / (fade + 1)))
          qOf(q[k], f, a)
          qOf(sm, f, b)
          if (a.dot(b) < 0) b.set(-b.x, -b.y, -b.z, -b.w)
          setQ(q[k], f, a.slerp(b, w))
        }
      }
    } else if (fx.kind === 'interp') {
      const f0 = Math.max(1, fx.f0)
      const f1 = Math.min(n - 2, fx.f1)
      if (f1 < f0) continue
      for (const k of bones) {
        qOf(q[k], f0 - 1, a)
        qOf(q[k], f1 + 1, b)
        if (a.dot(b) < 0) b.set(-b.x, -b.y, -b.z, -b.w)
        for (let f = f0; f <= f1; f++) setQ(q[k], f, r.copy(a).slerp(b, (f - f0 + 1) / (f1 - f0 + 2)))
      }
    } else if (fx.kind === 'clamp' && fx.parent && q[fx.parent] && bones[0]) {
      const k = bones[0]
      const ax = new THREE.Vector3(...(fx.axis ?? [1, 0, 0]))
      for (let f = Math.max(0, fx.f0 - 3); f <= Math.min(n - 1, fx.f1 + 3); f++) {
        qOf(q[fx.parent], f, pq)
        qOf(q[k], f, a)
        r.copy(pq).invert().multiply(a)
        if (r.w < 0) r.set(-r.x, -r.y, -r.z, -r.w)
        if (fx.mode === 'angle') {
          const ang = 2 * Math.acos(Math.min(1, r.w))
          const hi = (fx.hi ?? 90) * DEG
          if (ang <= hi) continue
          r.copy(id.identity().slerp(r, hi / ang))
        } else {
          twistAbout(r, ax, tw)
          const flex = 2 * Math.atan2(tw.x * ax.x + tw.y * ax.y + tw.z * ax.z, tw.w)
          const fl = clamp(flex, (fx.lo ?? -2) * DEG, (fx.hi ?? 150) * DEG)
          if (Math.abs(fl - flex) < 1e-6) continue
          r.multiply(tw.clone().invert()).multiply(b.setFromAxisAngle(ax, fl))
        }
        setQ(q[k], f, pq.multiply(r))
      }
    }
  }
}

// ---------------------------------------------------------------- leg model
const SIDES = ['Left', 'Right'] as const
type Chain = { up: string; lo: string; ft: string; o1: THREE.Vector3; o2: THREE.Vector3; o3: THREE.Vector3; l1: number; l2: number }
function chains(rest: Rest): Chain[] {
  const v = (n: string) => new THREE.Vector3(...(rest[n] ?? [0, 0, 0]))
  return SIDES.filter((s) => rest[`${s}UpperLeg`] && rest[`${s}LowerLeg`] && rest[`${s}Foot`] && rest.Hips).map((s) => {
    const up = `${s}UpperLeg`
    const lo = `${s}LowerLeg`
    const ft = `${s}Foot`
    const o1 = v(up).sub(v('Hips'))
    const o2 = v(lo).sub(v(up))
    const o3 = v(ft).sub(v(lo))
    return { up, lo, ft, o1, o2, o3, l1: o2.length(), l2: o3.length() }
  })
}
export const qOf = (a: number[], f: number, out = new THREE.Quaternion()) => out.set(a[f * 4], a[f * 4 + 1], a[f * 4 + 2], a[f * 4 + 3])
export function setQ(a: number[], f: number, q: THREE.Quaternion) {
  const s = q.w < 0 ? -1 : 1
  a[f * 4] = s * q.x
  a[f * 4 + 1] = s * q.y
  a[f * 4 + 2] = s * q.z
  a[f * 4 + 3] = s * q.w
}
/** Finger limits: index..little are hinges (curl about z, mirrored left/right); sideways / twist is capped. Works in place on world-delta quats (idempotent). */
export function fixFingers(q: Record<string, number[]>, n: number, ff: FingerFix) {
  if (!ff.on) return
    const orig: Record<string, number[]> = {}
    for (const k of Object.keys(q)) if (FINGER.test(k) || /Hand$/.test(k)) orig[k] = q[k].slice()
    const par0 = new THREE.Quaternion()
    const par1 = new THREE.Quaternion()
    const cur = new THREE.Quaternion()
    const rel = new THREE.Quaternion()
    const v = new THREE.Vector3()
    for (const side of ['Left', 'Right']) {
      const sgn = side === 'Left' ? -1 : 1 // sign of z that means "curl"
      for (const fg of ['Index', 'Middle', 'Ring', 'Little']) {
        let pk = side + 'Hand'
        for (const seg of ['Proximal', 'Intermediate', 'Distal']) {
          const k = side + fg + seg
          if (!q[k] || !orig[k] || !orig[pk]) break
          const c0 = ff.curl ?? 55
          const lim = seg === 'Proximal' ? c0 : seg === 'Intermediate' ? c0 * 1.1 : c0 * 0.8
          for (let f = 0; f < n; f++) {
            qOf(orig[pk], f, par0)
            qOf(orig[k], f, cur)
            rel.copy(par0).invert().multiply(cur)
            if (rel.w < 0) rel.set(-rel.x, -rel.y, -rel.z, -rel.w)
            const ang = 2 * Math.acos(Math.min(1, rel.w))
            const sn = Math.sin(ang / 2)
            if (sn > 1e-6) v.set((rel.x / sn) * ang, (rel.y / sn) * ang, (rel.z / sn) * ang)
            else v.set(0, 0, 0)
            v.x = clamp(v.x, -ff.twist * DEG, ff.twist * DEG)
            v.y = clamp(v.y, -ff.spread * DEG, ff.spread * DEG)
            v.z = sgn * clamp(v.z * sgn, -ff.back * DEG, lim * DEG)
            const a2 = v.length()
            if (a2 > 1e-6) rel.setFromAxisAngle(v.multiplyScalar(1 / a2), a2)
            else rel.identity()
            qOf(q[pk], f, par1) // the already-fixed parent
            setQ(q[k], f, par1.multiply(rel))
          }
          pk = k
        }
      }
    }
}
const RELAX_Z = new THREE.Vector3(0, 0, 1)
/** Relaxed resting curl of a finger joint relative to its parent (thumb stays straight). */
export function relaxedRel(side: string, fg: string, seg: string, out: THREE.Quaternion) {
  const deg = fg === 'Thumb' ? 0 : (seg === 'Proximal' ? 14 : seg === 'Intermediate' ? 20 : 9) * (fg === 'Little' ? 1.15 : fg === 'Index' ? 0.8 : 1)
  return out.setFromAxisAngle(RELAX_Z, (side === 'Left' ? -1 : 1) * deg * DEG)
}
/** Finger intensity: blends each joint's rotation RELATIVE TO ITS PARENT (hand -> finger chain) between a relaxed hand (0) and the capture (1), so fingers keep following the hand. In place. */
export function scaleFingers(q: Record<string, number[]>, n: number, amount: number) {
  if (amount === 1) return
  const orig: Record<string, number[]> = {}
  for (const k of Object.keys(q)) if (FINGER.test(k) || /Hand$/.test(k)) orig[k] = q[k].slice()
  const p0 = new THREE.Quaternion(), p1 = new THREE.Quaternion(), cur = new THREE.Quaternion(), id = new THREE.Quaternion()
  for (const side of ['Left', 'Right'])
    for (const fg of ['Thumb', 'Index', 'Middle', 'Ring', 'Little']) {
      let pk = side + 'Hand'
      for (const seg of ['Proximal', 'Intermediate', 'Distal']) {
        const k = side + fg + seg
        if (!q[k] || !orig[k] || !orig[pk]) break
        for (let f = 0; f < n; f++) {
          qOf(orig[pk], f, p0)
          qOf(orig[k], f, cur)
          cur.premultiply(p0.invert()) // relative to the original parent
          cur.copy(relaxedRel(side, fg, seg, id).slerp(cur, amount))
          qOf(q[pk], f, p1) // already scaled parent
          setQ(q[k], f, p1.multiply(cur))
        }
        pk = k
      }
    }
}
/** Replaces the fingers with a relaxed hand that follows the wrist (only if they were saved detached, unless `force`). */
export function repairDetachedFingers(q: Record<string, number[]>, n: number, force = false): boolean {
  const hasIdentity = (k: string) => {
    let m = 0
    const a = q[k]
    for (let f = 0; f < n; f++) m = Math.max(m, 2 * Math.acos(Math.min(1, Math.abs(a[f * 4 + 3]))))
    return m < 0.09
  }
  const probes = ['LeftIndexProximal', 'RightIndexProximal', 'LeftMiddleProximal', 'RightMiddleProximal'].filter((k) => q[k])
  if (!probes.length || (!force && !probes.every(hasIdentity))) return false
  const par = new THREE.Quaternion(), rel = new THREE.Quaternion()
  for (const side of ['Left', 'Right'])
    for (const fg of ['Thumb', 'Index', 'Middle', 'Ring', 'Little']) {
      let pk = side + 'Hand'
      for (const seg of ['Proximal', 'Intermediate', 'Distal']) {
        const k = side + fg + seg
        if (!q[k] || !q[pk]) break
        relaxedRel(side, fg, seg, rel)
        for (let f = 0; f < n; f++) {
          qOf(q[pk], f, par)
          setQ(q[k], f, par.multiply(rel))
        }
        pk = k
      }
    }
  return true
}
/** Twist of q about the unit axis (returned normalised). */
export function twistAbout(q: THREE.Quaternion, axis: THREE.Vector3, out = new THREE.Quaternion()) {
  const d = q.x * axis.x + q.y * axis.y + q.z * axis.z
  out.set(axis.x * d, axis.y * d, axis.z * d, q.w)
  const l = out.length()
  if (l < 1e-9) return out.identity()
  return out.set(out.x / l, out.y / l, out.z / l, out.w / l)
}
export const AX = new THREE.Vector3(1, 0, 0)
const AY = new THREE.Vector3(0, 1, 0)

export type Series = {
  frames: number
  ankleY: [number[], number[]] // L, R (mascot metres)
  ankleXZ: [number[][], number[][]]
  flex: [number[], number[]] // knee flexion in degrees, + = bending
  off: [number[], number[]] // knee off-axis (non-hinge) rotation in degrees
  twist: [number[], number[]] // thigh twist about its own axis, degrees
  contact: [boolean[], boolean[]]
  jerk: number[] // per frame: biggest one-frame turn (degrees) of the hips and leg bones
}

/** Forward kinematics of the legs for every frame, using the clip's (already final) hips. */
export function legSeries(d: Raw, rest: Rest): Series | null {
  const cs = chains(rest)
  if (cs.length < 2 || !d.hips || d.hips.length < d.frames * 3) return null
  const n = d.frames
  const S: Series = { frames: n, ankleY: [[], []], ankleXZ: [[], []], flex: [[], []], off: [[], []], twist: [[], []], contact: [[], []], jerk: [] }
  const dh = new THREE.Quaternion()
  const dt = new THREE.Quaternion()
  const ds = new THREE.Quaternion()
  const r = new THREE.Quaternion()
  const tw = new THREE.Quaternion()
  const sw = new THREE.Quaternion()
  const H = new THREE.Vector3()
  const K = new THREE.Vector3()
  const A = new THREE.Vector3()
  for (let f = 0; f < n; f++) {
    let jm = 0
    if (f > 0)
      for (const k of ['Hips', ...cs.flatMap((c) => [c.up, c.lo, c.ft])]) {
        const a = d.q[k]
        const dot = Math.abs(a[f * 4] * a[f * 4 - 4] + a[f * 4 + 1] * a[f * 4 - 3] + a[f * 4 + 2] * a[f * 4 - 2] + a[f * 4 + 3] * a[f * 4 - 1])
        jm = Math.max(jm, (2 * Math.acos(Math.min(1, dot)) * 180) / Math.PI)
      }
    S.jerk.push(jm)
    qOf(d.q.Hips, f, dh)
    cs.forEach((c, i) => {
      qOf(d.q[c.up], f, dt)
      qOf(d.q[c.lo], f, ds)
      H.set(d.hips![f * 3], d.hips![f * 3 + 1], d.hips![f * 3 + 2]).add(c.o1.clone().applyQuaternion(dh))
      K.copy(H).add(c.o2.clone().applyQuaternion(dt))
      A.copy(K).add(c.o3.clone().applyQuaternion(ds))
      S.ankleY[i].push(A.y)
      S.ankleXZ[i].push([A.x, A.z])
      r.copy(dt).invert().multiply(ds)
      if (r.w < 0) r.set(-r.x, -r.y, -r.z, -r.w)
      twistAbout(r, AX, tw)
      S.flex[i].push(2 * Math.atan2(tw.x, tw.w) / DEG)
      sw.copy(r).multiply(tw.clone().invert())
      S.off[i].push((2 * Math.atan2(Math.hypot(sw.x, sw.y, sw.z), Math.abs(sw.w))) / DEG)
      twistAbout(dt, AY, tw)
      S.twist[i].push((2 * Math.atan2(tw.y, tw.w)) / DEG)
    })
  }
  return S
}

export function contacts(zs: number[], xz: number[][], floorY: number, tol: number, vTol = 0.025, minLen = 4, maxGap = 2): [number, number][] {
  const n = zs.length
  const c = zs.map((y, i) => y - floorY < tol && (i === 0 || Math.hypot(xz[i][0] - xz[i - 1][0], xz[i][1] - xz[i - 1][1]) < vTol))
  for (let i = 0; i < n; ) {
    if (!c[i]) {
      let j = i
      while (j < n && !c[j]) j++
      if (i > 0 && j < n && j - i <= maxGap) for (let k = i; k < j; k++) c[k] = true
      i = j
    } else i++
  }
  const segs: [number, number][] = []
  for (let i = 0; i < n; ) {
    if (c[i]) {
      let j = i
      while (j < n && c[j]) j++
      if (j - i >= minLen) segs.push([i, j - 1])
      i = j
    } else i++
  }
  return segs
}

// ---------------------------------------------------------------- speed
/** Speed multiplier at position u (0..1) of the clip: smooth monotone curve through the keys, held outside them, times the global `speed`. */
export function speedAt(speed: number, keys: SpeedKey[] | undefined, u: number): number {
  let v = 1
  if (keys && keys.length) v = keyCurve(keys.map((k) => ({ f: k.u, x: k.v, y: 0, z: 0 })))(u, [0, 0, 0])[0]
  return Math.max(0.1, Math.min(8, v * speed))
}
/** Retimes the clip in place (q arrays are replaced): the output frame i shows the source at the time where the cumulative 1/speed reaches i. Returns the new hips and frame count. */
function resampleSpeed(q: Record<string, number[]>, hips: number[], n: number, speed: number, keys?: SpeedKey[]): { hips: number[]; n: number } {
  const cum = [0]
  for (let k = 0; k < n - 1; k++) cum.push(cum[k] + 1 / speedAt(speed, keys, (k + 0.5) / (n - 1)))
  const total = cum[n - 1]
  const m = Math.max(2, Math.round(total) + 1)
  const src: [number, number][] = [] // [frame k, fraction a] per output frame
  let k = 0
  for (let i = 0; i < m; i++) {
    const c = (i * total) / (m - 1)
    while (k < n - 2 && c > cum[k + 1]) k++
    const d = cum[k + 1] - cum[k]
    src.push([k, d > 0 ? Math.max(0, Math.min(1, (c - cum[k]) / d)) : 0])
  }
  const a = new THREE.Quaternion()
  const b = new THREE.Quaternion()
  for (const name in q) {
    const o: number[] = new Array(m * 4)
    for (let i = 0; i < m; i++) {
      const [f, t] = src[i]
      qOf(q[name], f, a)
      qOf(q[name], f + 1, b)
      a.slerp(b, t)
      o[i * 4] = a.x
      o[i * 4 + 1] = a.y
      o[i * 4 + 2] = a.z
      o[i * 4 + 3] = a.w
    }
    q[name] = o
  }
  let h = hips
  if (hips.length >= n * 3) {
    h = new Array(m * 3)
    for (let i = 0; i < m; i++) {
      const [f, t] = src[i]
      for (let c = 0; c < 3; c++) h[i * 3 + c] = hips[f * 3 + c] * (1 - t) + hips[(f + 1) * 3 + c] * t
    }
  }
  return { hips: h, n: m }
}

/** Hips position keys (pseudo-bone `HipsPos`, centimetres in mascot space) added to / taken out of the hips track (sign = +1 / -1). */
export function applyHipsPos(hips: number[], n: number, keys: Keys | undefined, sign = 1) {
  const b = keys?.HipsPos
  if (!b || !b.k.length || hips.length < n * 3) return
  const c = keyCurve(b.k)
  const v: [number, number, number] = [0, 0, 0]
  for (let f = 0; f < n; f++) {
    c(f, v)
    for (let i = 0; i < 3; i++) hips[f * 3 + i] += (sign * v[i]) / 100
  }
}

// ---------------------------------------------------------------- main edit
export function buildEdited(b: Raw, e0: Edit, rest: Rest): Raw & { info: { sitting: boolean; groundOffset: number; planted: number } } {
  const e = effEdit(e0)
  const F = b.frames
  const s = Math.max(0, Math.min(F - 2, e.start))
  const t = Math.max(s + 1, Math.min(F - 1, e.end < 0 ? F - 1 : e.end))
  let n = t - s + 1
  const q: Record<string, number[]> = {}
  for (const k in b.q) q[k] = b.q[k].slice(s * 4, (t + 1) * 4)
  let hips = b.hips && b.hips.length >= F * 3 ? b.hips.slice(s * 3, (t + 1) * 3) : []
  if ((e.speed ?? 1) !== 1 || e.speedCurve?.length) {
    const r = resampleSpeed(q, hips, n, e.speed ?? 1, e.speedCurve)
    hips = r.hips
    n = r.n
  }
  if (e.smooth > 0) {
    for (const k in q) q[k] = smoothQ(q[k], n, e.smooth)
    if (hips.length) hips = smoothV3(hips, n, e.smooth)
  }
  if (e.loop) {
    const N = Math.min(e.loopN, Math.floor(n / 2))
    if (N >= 2) {
      for (const k in q) {
        const a = q[k]
        for (let i = 0; i < N; i++) {
          const f = n - N + i
          const w = smoothstep((i + 1) / N)
          const dot = a[f * 4] * a[0] + a[f * 4 + 1] * a[1] + a[f * 4 + 2] * a[2] + a[f * 4 + 3] * a[3]
          const sg = dot < 0 ? -1 : 1
          for (let c = 0; c < 4; c++) a[f * 4 + c] = a[f * 4 + c] * (1 - w) + sg * a[c] * w
          normQ(a, f * 4)
        }
      }
      if (hips.length)
        for (let i = 0; i < N; i++) {
          const f = n - N + i
          const w = smoothstep((i + 1) / N)
          for (let c = 0; c < 3; c++) hips[f * 3 + c] = hips[f * 3 + c] * (1 - w) + hips[c] * w
        }
    }
  }
  // ---- level the hips: keep the turn (yaw), take out the tilt; every bone's rotation is absolute, so the torso stays as it was
  for (const [bones, lvl] of [[['Hips'], e.hipsLevel], [['Spine', 'Chest', 'UpperChest'], e.spineLevel]] as const) {
    if (!lvl || lvl <= 0) continue
    const L = Math.min(1, lvl)
    const cur = new THREE.Quaternion()
    const tw = new THREE.Quaternion()
    for (const k of bones) {
      if (!q[k]) continue
      for (let f = 0; f < n; f++) {
        qOf(q[k], f, cur)
        twistAbout(cur, AY, tw)
        setQ(q[k], f, cur.slerp(tw, L).normalize())
      }
    }
  }
  // ---- legs: knee hinge + thigh twist (before hips so the leg shape is final when we measure the floor)
  const cs = chains(rest)
  const restHipsY = rest.Hips?.[1] ?? 0.788
  const restAnkleY = cs.length ? Math.min(...cs.map((c) => rest[c.ft][1])) : 0.116
  if (e.legs.smooth > 0 && cs.length) {
    // light low-pass on the hips and legs only: takes out the capture's little jitters without softening the arms
    for (const k of ['Hips', ...cs.flatMap((c) => [c.up, c.lo, c.ft])]) if (q[k]) q[k] = smoothQ(q[k], n, e.legs.smooth)
    if (hips.length) hips = smoothV3(hips, n, e.legs.smooth)
  }
  if ((e.legs.calm ?? 0) > 0 && cs.length) {
    // damp the legs' motion: every leg bone is pulled toward its own average pose over the clip, so the legs shake less and the body reads as resting on the sign
    const m = new THREE.Quaternion()
    const cq = new THREE.Quaternion()
    const ref = new THREE.Quaternion()
    for (const k of cs.flatMap((c) => [c.up, c.lo, c.ft])) {
      const a = q[k]
      if (!a) continue
      qOf(a, Math.floor(n / 2), ref)
      let sx = 0, sy = 0, sz = 0, sw = 0
      for (let f = 0; f < n; f++) {
        qOf(a, f, cq)
        const sg = cq.dot(ref) < 0 ? -1 : 1
        sx += sg * cq.x; sy += sg * cq.y; sz += sg * cq.z; sw += sg * cq.w
      }
      m.set(sx, sy, sz, sw).normalize()
      for (let f = 0; f < n; f++) {
        qOf(a, f, cq)
        if (cq.dot(m) < 0) cq.set(-cq.x, -cq.y, -cq.z, -cq.w)
        setQ(a, f, cq.slerp(m, e.legs.calm!))
      }
    }
  }
  if (cs.length && (e.legs.knee > 0 || e.legs.twistMax > 0)) {
    const dt = new THREE.Quaternion()
    const ds = new THREE.Quaternion()
    const df = new THREE.Quaternion()
    const r = new THREE.Quaternion()
    const tw = new THREE.Quaternion()
    const sw = new THREE.Quaternion()
    const C = new THREE.Quaternion()
    const wrapA = (x: number) => ((x + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI
    for (const c of cs) {
      // the thigh's habitual twist (median over the clip): a deliberate constant rotation (e.g. a manual orientation fix) is kept,
      // only swings away from it are limited
      let med = 0
      if (e.legs.twistMax > 0) {
        const as: number[] = []
        for (let f = 0; f < n; f++) {
          qOf(q[c.up], f, dt)
          twistAbout(dt, AY, tw)
          as.push(wrapA(2 * Math.atan2(tw.y, tw.w)))
        }
        as.sort((x, y) => x - y)
        med = as[Math.floor(as.length / 2)]
      }
      for (let f = 0; f < n; f++) {
        qOf(q[c.up], f, dt)
        qOf(q[c.lo], f, ds)
        qOf(q[c.ft], f, df)
        if (e.legs.twistMax > 0) {
          // limit the thigh's twist about its own axis; the shin and foot follow so the knee relation is kept
          twistAbout(dt, AY, tw)
          const ang = 2 * Math.atan2(tw.y, tw.w)
          const a = wrapA(ang - med)
          const lim = e.legs.twistMax * DEG
          if (Math.abs(a) > lim) {
            const want = new THREE.Quaternion().setFromAxisAngle(AY, med + Math.sign(a) * lim)
            const swing = dt.clone().multiply(tw.clone().invert())
            const nt = swing.multiply(want)
            C.copy(nt).multiply(dt.clone().invert())
            ds.premultiply(C)
            df.premultiply(C)
            dt.copy(nt)
          }
        }
        if (e.legs.knee > 0) {
          r.copy(dt).invert().multiply(ds)
          if (r.w < 0) r.set(-r.x, -r.y, -r.z, -r.w)
          twistAbout(r, AX, tw)
          sw.copy(r).multiply(tw.clone().invert())
          if (sw.w < 0) sw.set(-sw.x, -sw.y, -sw.z, -sw.w)
          // flexion only: no hyperextension, and the off-axis wobble is faded out by `knee`
          let flex = 2 * Math.atan2(tw.x, tw.w)
          flex = clamp(flex, -2 * DEG, 150 * DEG)
          tw.setFromAxisAngle(AX, flex)
          const swing = new THREE.Quaternion().slerp(sw, 1 - e.legs.knee)
          r.copy(swing).multiply(tw)
          const ns = dt.clone().multiply(r)
          // the foot keeps its own world orientation relative to the shin
          df.premultiply(ns.clone().multiply(ds.clone().invert()))
          ds.copy(ns)
        }
        setQ(q[c.up], f, dt)
        setQ(q[c.lo], f, ds)
        setQ(q[c.ft], f, df)
      }
    }
  }
  fixFingers(q, n, e.fingerFix ?? DEFAULT_EDIT.fingerFix)
  // ---- manual bone fixes: a constant world rotation on top of the clip (children keep their own world orientation unless `follow`)
  {
    const has = (k: string) => !!q[k]
    const R = new THREE.Quaternion()
    const eu = new THREE.Euler()
    const cur = new THREE.Quaternion()
    const apply = (bone: string, b: BoneEdit, mirrored: boolean) => {
      eu.set(b.x * DEG, (mirrored ? -b.y : b.y) * DEG, (mirrored ? -b.z : b.z) * DEG, 'XYZ')
      R.setFromEuler(eu)
      const targets = [bone]
      if (b.follow) for (const k of Object.keys(q)) for (let p = parentOf(k, has); p; p = parentOf(p, has)) if (p === bone) { targets.push(k); break }
      for (const k of targets) {
        const a = q[k]
        if (!a) continue
        for (let f = 0; f < n; f++) {
          qOf(a, f, cur)
          setQ(a, f, cur.premultiply(R).normalize())
        }
      }
    }
    for (const [bone, b] of Object.entries(e.bones)) {
      if (isZero(b)) continue
      if (has(bone)) apply(bone, b, false)
      const m = b.mirror ? mirrorName(bone) : null
      if (m && has(m) && !e.bones[m]) apply(m, b, true)
    }
  }
  // ---- hips: in-place options on x/z (only for takes still in recorded coordinates)
  const edited = (b.version ?? 1) >= 2
  if (hips.length && !edited && e.hips !== 'keep') {
    const x0 = hips[0]
    const z0 = hips[2]
    const dx = hips[(n - 1) * 3] - x0
    const dz = hips[(n - 1) * 3 + 2] - z0
    for (let f = 0; f < n; f++) {
      if (e.hips === 'lock') {
        hips[f * 3] = x0
        hips[f * 3 + 2] = z0
      } else {
        hips[f * 3] -= (dx * f) / (n - 1)
        hips[f * 3 + 2] -= (dz * f) / (n - 1)
      }
    }
  }
  // ---- hips into mascot space
  let sitting = false
  let groundOffset = 0
  if (hips.length && !edited) {
    const mean = [0, 0, 0]
    for (let f = 0; f < n; f++) for (let c = 0; c < 3; c++) mean[c] += hips[f * 3 + c] / n
    const scale = mean[1] > 0.2 ? restHipsY / mean[1] : 1
    // lowest ankle if the hips were just centred on their mean ("mean" mode)
    const probe: Raw = { fps: b.fps, frames: n, hips: hips.map((v, i) => (i % 3 === 1 ? restHipsY + (v - mean[1]) * scale : (v - mean[i % 3]) * scale)), q }
    const ps = legSeries(probe, rest)
    const low = ps ? Math.min(...ps.ankleY[0], ...ps.ankleY[1]) : restAnkleY
    sitting = low - restAnkleY > 0.08 // feet never reach the floor: seated / hanging take
    const useAbs = e.hipsY === 'abs' || (e.hipsY === 'auto' && sitting)
    const doGround = e.ground === 'on' || (e.ground === 'auto' && !sitting)
    groundOffset = doGround && !useAbs ? restAnkleY - low : 0
    const out = new Array<number>(hips.length)
    for (let f = 0; f < n; f++) {
      out[f * 3] = (hips[f * 3] - mean[0]) * scale
      out[f * 3 + 2] = (hips[f * 3 + 2] - mean[2]) * scale
      out[f * 3 + 1] = useAbs ? hips[f * 3 + 1] * scale : restHipsY + (hips[f * 3 + 1] - mean[1]) * scale + groundOffset
    }
    hips = out
  }
  applyHipsPos(hips, n, e.keys) // moved by hand: before the foot planting, so the feet stay put while the hips move
  const res: Raw & { info: { sitting: boolean; groundOffset: number; planted: number } } = { version: 2, fps: b.fps, frames: n, hips, q, info: { sitting, groundOffset, planted: 0 } }

  // ---- glue: when both feet lift off the floor together (the capture rose on tiptoe / bounced), the hips come down by that much so the soles stay on it
  if ((e.legs.glue ?? 0) > 0 && cs.length && hips.length) {
    const fy0 = restAnkleY + (e.legs.floorOn ? e.legs.floor ?? 0 : 0)
    const s0 = legSeries(res, rest)
    if (s0) {
      const lift = new Array<number>(n).fill(0)
      for (let f = 0; f < n; f++) lift[f] = Math.max(0, Math.min(...s0.ankleY.map((a) => a[f])) - fy0 - 0.004)
      const R = 4
      for (let f = 0; f < n; f++) {
        let sum = 0
        let cnt = 0
        for (let g = Math.max(0, f - R); g <= Math.min(n - 1, f + R); g++) { sum += lift[g]; cnt++ }
        hips[f * 3 + 1] -= Math.min(lift[f], sum / cnt) * Math.min(1, e.legs.glue!) // never lowers more than the smoothed value: no dips between lifts
      }
    }
  }
  // ---- plant feet: hold each foot where it lands, solved with two-bone IK on thigh + shin
  if (e.legs.plant && cs.length && hips.length) {
    const fy = restAnkleY + (e.legs.floorOn ? e.legs.floor ?? 0 : 0) // ankle height of the (real or fake) floor
    const ser = legSeries(res, rest)
    if (ser) {
      const dh = new THREE.Quaternion()
      const dt = new THREE.Quaternion()
      const ds = new THREE.Quaternion()
      const H = new THREE.Vector3()
      const K = new THREE.Vector3()
      const T = new THREE.Vector3()
      const dir = new THREE.Vector3()
      const pole = new THREE.Vector3()
      const K2 = new THREE.Vector3()
      const d1 = new THREE.Vector3()
      const d2 = new THREE.Vector3()
      const C = new THREE.Quaternion()
      const o1 = new THREE.Quaternion()
      const o2 = new THREE.Quaternion()
      let planted = 0
      const df0 = new THREE.Quaternion()
      const tw0 = new THREE.Quaternion()
      const flatF = new THREE.Quaternion()
      cs.forEach((c, i) => {
        const segs = e.legs.floorOn ? contacts(ser.ankleY[i], ser.ankleXZ[i], fy, Math.max(e.legs.plantTol, 0.09), 0.06, 3, 4) : contacts(ser.ankleY[i], ser.ankleXZ[i], fy, e.legs.plantTol)
        planted += segs.length
        const w = new Array<number>(n).fill(0)
        const hold: ([number, number] | null)[] = new Array(n).fill(null)
        for (const [a, bb] of segs) {
          let mx = 0
          let mz = 0
          for (let f = a; f <= bb; f++) {
            mx += ser.ankleXZ[i][f][0]
            mz += ser.ankleXZ[i][f][1]
          }
          mx /= bb - a + 1
          mz /= bb - a + 1
          for (let f = a; f <= bb; f++) {
            const ez = Math.max(e.legs.ease, e.legs.floorOn ? 12 : 8)
            w[f] = smoothstep(Math.min((f - a + 1) / ez, (bb - f + 1) / ez))
            hold[f] = [mx, mz]
          }
        }
        for (let f = 0; f < n; f++) {
          if (!w[f]) continue
          qOf(q.Hips, f, dh)
          qOf(q[c.up], f, dt)
          qOf(q[c.lo], f, ds)
          o1.copy(dt)
          o2.copy(ds)
          H.set(hips[f * 3], hips[f * 3 + 1], hips[f * 3 + 2]).add(c.o1.clone().applyQuaternion(dh))
          K.copy(H).add(c.o2.clone().applyQuaternion(dt))
          const ay = ser.ankleY[i][f]
          T.set(
            ser.ankleXZ[i][f][0] * (1 - w[f]) + hold[f]![0] * w[f],
            ay * (1 - w[f]) + (ay - fy < e.legs.plantTol ? fy : ay) * w[f],
            ser.ankleXZ[i][f][1] * (1 - w[f]) + hold[f]![1] * w[f],
          )
          // x/z of T are in the ankle's (x,z) = world x,z; y above. Re-order: ankleXZ is [x,z]
          T.set(T.x, T.y, T.z)
          dir.copy(T).sub(H)
          let dist = dir.length()
          if (dist < 1e-6) continue
          dist = clamp(dist, Math.abs(c.l1 - c.l2) + 1e-3, (c.l1 + c.l2) * 0.999)
          dir.normalize()
          T.copy(H).addScaledVector(dir, dist)
          pole.copy(K).sub(H)
          pole.addScaledVector(dir, -pole.dot(dir))
          if (pole.lengthSq() < 1e-8) pole.set(0, 0, 1).addScaledVector(dir, -dir.z)
          pole.normalize()
          const a = (c.l1 * c.l1 - c.l2 * c.l2 + dist * dist) / (2 * dist)
          const hgt = Math.sqrt(Math.max(0, c.l1 * c.l1 - a * a))
          K2.copy(H).addScaledVector(dir, a).addScaledVector(pole, hgt)
          d1.copy(c.o2).applyQuaternion(dt).normalize()
          C.setFromUnitVectors(d1, K2.clone().sub(H).normalize())
          dt.premultiply(C)
          d2.copy(c.o3).applyQuaternion(ds).normalize()
          C.setFromUnitVectors(d2, T.clone().sub(K2).normalize())
          ds.premultiply(C)
          // fade the IK solution in with the contact weight, so a foot never pops when it lands or lifts
          dt.copy(o1.clone().slerp(dt.clone(), w[f]))
          ds.copy(o2.clone().slerp(ds.clone(), w[f]))
          setQ(q[c.up], f, dt)
          setQ(q[c.lo], f, ds)
          // the sole adapts to the floor: while planted the foot keeps only its heading and lies flat (fades in/out with the contact weight)
          const fl = (e.legs.flat ?? (e.legs.floorOn ? 1 : 0)) * w[f]
          if (fl > 0) {
            qOf(q[c.ft], f, df0)
            flatF.copy(twistAbout(df0, AY, tw0))
            setQ(q[c.ft], f, df0.slerp(flatF, fl))
          }
        }
      })
      res.info.planted = planted
    }
  }
  // ---- per-bone keyframes: last, so they sit on top of everything (incl. the foot IK)
  if (e.keys) applyKeys(q, n, e.keys)
  // ---- scanner fixes: very last
  if (e.fixes?.length) applyFixes(q, n, e.fixes)
  return res
}

// ---------------------------------------------------------------- diagnosis
export type Issue = { level: 'warn' | 'info' | 'ok'; text: string }
export function diagnose(d: Raw, rest: Rest, info?: { sitting: boolean; planted: number }): { issues: Issue[]; series: Series | null } {
  const ser = legSeries(d, rest)
  const issues: Issue[] = []
  if (!ser) return { issues, series: null }
  const restAnkleY = Math.min(...(['LeftFoot', 'RightFoot'] as const).map((k) => rest[k]?.[1] ?? 0.116))
  const pct = (a: boolean[]) => Math.round((a.filter(Boolean).length / Math.max(1, a.length)) * 100)
  const p95 = (a: number[]) => {
    const s = a.map(Math.abs).sort((x, y) => x - y)
    return s[Math.floor(s.length * 0.95)] ?? 0
  }
  const lowest = ser.ankleY[0].map((y, f) => Math.min(y, ser.ankleY[1][f]))
  const lowMin = Math.min(...lowest)
  const up = pct(lowest.map((y) => y - restAnkleY > 0.03))
  if (info?.sitting) issues.push({ level: 'info', text: `Toma sentada o colgada: los pies no llegan al suelo (${((lowMin - restAnkleY) * 100).toFixed(0)} cm). Se mantiene la altura de la cadera tal cual.` })
  else if (lowMin - restAnkleY < -0.02) issues.push({ level: 'warn', text: `Pies hundidos ${((restAnkleY - lowMin) * 100).toFixed(0)} cm bajo el suelo.` })
  else if (up > 35) issues.push({ level: 'warn', text: `El pie más bajo está en el aire (>3 cm) el ${up}% del tiempo: parece flotar.` })
  const slide = [0, 1].map((i) => {
    let m = 0
    for (let f = 1; f < ser.frames; f++)
      if (ser.ankleY[i][f] - restAnkleY < 0.04 && ser.ankleY[i][f - 1] - restAnkleY < 0.04) m += Math.hypot(ser.ankleXZ[i][f][0] - ser.ankleXZ[i][f - 1][0], ser.ankleXZ[i][f][1] - ser.ankleXZ[i][f - 1][1])
    return m
  })
  if (Math.max(...slide) > 0.25) issues.push({ level: 'warn', text: `Un pie resbala ${Math.max(...slide).toFixed(2)} m mientras está apoyado. Usa «Fijar pies».` })
  const offP = Math.max(p95(ser.off[0]), p95(ser.off[1]))
  if (offP > 10) issues.push({ level: 'warn', text: `Rodillas torcidas: giran fuera de su bisagra hasta ${offP.toFixed(0)}° (p95). Usa «Rodillas».` })
  const hyp = Math.min(...ser.flex[0], ...ser.flex[1])
  if (hyp < -5) issues.push({ level: 'warn', text: `Rodilla hiperextendida (${hyp.toFixed(0)}°).` })
  const twP = Math.max(p95(ser.twist[0]), p95(ser.twist[1]))
  if (twP > 30) issues.push({ level: 'warn', text: `Muslos muy girados sobre sí mismos (${twP.toFixed(0)}° p95). Usa «Limitar giro del muslo».` })
  const js = [...ser.jerk].sort((a, b) => a - b)
  const jmed = js[Math.floor(js.length / 2)] ?? 0
  let jf = 0
  ser.jerk.forEach((v, f) => v > ser.jerk[jf] && (jf = f))
  if (ser.jerk[jf] > 3 && ser.jerk[jf] > 5 * (jmed + 0.2)) issues.push({ level: 'warn', text: `Salto brusco en el fotograma ${jf}: cadera o piernas giran ${ser.jerk[jf].toFixed(1)}° de golpe. Prueba «Suavizar cadera y piernas».` })
  if (info && info.planted > 0) issues.push({ level: 'info', text: `${info.planted} apoyos de pie fijados con IK.` })
  if (!issues.some((i) => i.level === 'warn')) issues.push({ level: 'ok', text: 'Piernas sin problemas detectados.' })
  return { issues, series: ser }
}

// ---------------------------------------------------------------- loop finder
export type LoopFix = { start: number; end: number; before: number; after: number }
/**
 * Best loop near the current trim: tries every (start, end) within `win` frames of the current ones and keeps the pair whose poses
 * (body bones + hip height) match best at the join and just around it, so the clip repeats with no visible seam. Lengths close to
 * the current one and positions close to the current marks are preferred. Degrees of mismatch before / after are returned.
 */
export function findLoop(b: Raw, start: number, end: number, win = 60, minLen = 24): LoopFix {
  const F = b.frames
  const bones = Object.keys(b.q).filter((k) => !FINGER.test(k) && !/Eye|Jaw|Toes/.test(k))
  const ang = (i: number, j: number) => {
    let sum = 0
    for (const k of bones) {
      const a = b.q[k]
      const dot = Math.abs(a[i * 4] * a[j * 4] + a[i * 4 + 1] * a[j * 4 + 1] + a[i * 4 + 2] * a[j * 4 + 2] + a[i * 4 + 3] * a[j * 4 + 3])
      sum += (2 * Math.acos(Math.min(1, dot)) * 180) / Math.PI
    }
    const h = b.hips && b.hips.length >= F * 3 ? 100 * Math.abs(b.hips[i * 3 + 1] - b.hips[j * 3 + 1]) : 0 // 1 cm of hip height ~ 1 degree
    return sum / bones.length + h
  }
  const clampF = (x: number) => Math.max(0, Math.min(F - 1, x))
  const mismatch = (s: number, t: number) => ang(s, t) + 0.5 * (ang(clampF(s + 1), clampF(t + 1)) + ang(clampF(s - 1), clampF(t - 1))) * 0.5
  const before = mismatch(start, end)
  let best = { start, end, cost: before }
  for (let s = Math.max(0, start - win); s <= Math.min(F - 2, start + win); s++)
    for (let t = Math.max(s + minLen, end - win); t <= Math.min(F - 1, end + win); t++) {
      const cost = mismatch(s, t) + 0.012 * (Math.abs(s - start) + Math.abs(t - end)) + 0.01 * Math.abs(t - s - (end - start))
      if (cost < best.cost) best = { start: s, end: t, cost }
    }
  return { start: best.start, end: best.end, before: ang(start, end), after: ang(best.start, best.end) }
}

/** Height (m above the ground) of a fake floor that the feet of this clip rest on: the low point of both ankles (10th percentile, so brief dips are ignored). */
export function suggestFloor(b: Raw, e: Edit, rest: Rest): number | null {
  const d = buildEdited(b, { ...e, fixes: undefined, legs: { ...e.legs, plant: false, floorOn: false } }, rest)
  const ser = legSeries(d, rest)
  if (!ser) return null
  const restAnkleY = Math.min(...(['LeftFoot', 'RightFoot'] as const).map((k) => rest[k]?.[1] ?? 0.116))
  const low = Math.min(...ser.ankleY.map((ys) => [...ys].sort((x, y) => x - y)[Math.floor(ys.length * 0.1)]))
  return Math.max(0, Math.round((low - restAnkleY) * 1000) / 1000)
}

// ---------------------------------------------------------------- two-bone IK (arms and legs) + look-at
// Same convention as the foot IK of buildEdited: the limb's two segments keep their rest lengths (l1, l2), the middle joint (elbow / knee)
// is placed on the plane given by the CURRENT middle joint (pole), and each bone gets the minimal world rotation that points its segment
// at the new joint position. Results are world-delta quaternions (relative to the rest pose), like everything else here.
export type Limb = { up: string; lo: string; end: string; l1: number; l2: number; o2: THREE.Vector3; o3: THREE.Vector3 }
/** Arm (UpperArm-LowerArm-Hand) or leg (UpperLeg-LowerLeg-Foot) of one side, with its rest segment vectors. */
export function limbOf(rest: Rest, side: 'Left' | 'Right', kind: 'arm' | 'leg'): Limb | null {
  const [up, lo, end] = kind === 'arm' ? [`${side}UpperArm`, `${side}LowerArm`, `${side}Hand`] : [`${side}UpperLeg`, `${side}LowerLeg`, `${side}Foot`]
  if (!rest[up] || !rest[lo] || !rest[end]) return null
  const v = (n: string) => new THREE.Vector3(...rest[n])
  const o2 = v(lo).sub(v(up))
  const o3 = v(end).sub(v(lo))
  return { up, lo, end, o2, o3, l1: o2.length(), l2: o3.length() }
}
/** World position of a bone by forward kinematics: hips position + rest offsets rotated by each parent's world delta. */
export function bonePos(rest: Rest, has: (n: string) => boolean, quat: (n: string) => THREE.Quaternion, hipsPos: THREE.Vector3, name: string, out = new THREE.Vector3()): THREE.Vector3 {
  const chain: string[] = []
  for (let p: string | null = name; p; p = parentOf(p, has)) chain.unshift(p)
  out.copy(hipsPos)
  const a = new THREE.Vector3()
  for (let i = 1; i < chain.length; i++) {
    const r0 = rest[chain[i - 1]]
    const r1 = rest[chain[i]]
    if (!r0 || !r1) continue
    out.add(a.set(r1[0] - r0[0], r1[1] - r0[1], r1[2] - r0[2]).applyQuaternion(quat(chain[i - 1])))
  }
  return out
}
export type TwoBone = { dt: THREE.Quaternion; ds: THREE.Quaternion; mid: THREE.Vector3; end: THREE.Vector3; clamped: boolean }
export const POLE_ARM = new THREE.Vector3(0, 0, -1)
export const POLE_LEG = new THREE.Vector3(0, 0, 1)
/**
 * Puts the limb's end at `target` (or as near as it can reach: the arm stretches towards it, never breaks).
 * root = world position of the first joint, pole = current position of the middle joint, dt0 / ds0 = current world deltas of the two bones.
 */
export function solveTwoBone(limb: Limb, root: THREE.Vector3, pole: THREE.Vector3, target: THREE.Vector3, dt0: THREE.Quaternion, ds0: THREE.Quaternion, fallback = POLE_LEG): TwoBone {
  const dir = target.clone().sub(root)
  let dist = dir.length()
  if (dist < 1e-6) dir.set(0, -1, 0)
  else dir.normalize()
  const lo = Math.abs(limb.l1 - limb.l2) + 1e-3
  const hi = (limb.l1 + limb.l2) * 0.999
  const clamped = dist > hi || dist < lo
  dist = clamp(dist, lo, hi)
  const T = root.clone().addScaledVector(dir, dist)
  const pv = pole.clone().sub(root)
  pv.addScaledVector(dir, -pv.dot(dir))
  if (pv.lengthSq() < 1e-8) pv.copy(fallback).addScaledVector(dir, -fallback.dot(dir))
  if (pv.lengthSq() < 1e-8) pv.set(1, 0, 0).addScaledVector(dir, -dir.x)
  pv.normalize()
  const a = (limb.l1 * limb.l1 - limb.l2 * limb.l2 + dist * dist) / (2 * dist)
  const h = Math.sqrt(Math.max(0, limb.l1 * limb.l1 - a * a))
  const K = root.clone().addScaledVector(dir, a).addScaledVector(pv, h)
  const C = new THREE.Quaternion()
  const dt = C.setFromUnitVectors(limb.o2.clone().applyQuaternion(dt0).normalize(), K.clone().sub(root).normalize()).clone().multiply(dt0)
  const ds = C.setFromUnitVectors(limb.o3.clone().applyQuaternion(ds0).normalize(), T.clone().sub(K).normalize()).clone().multiply(ds0)
  return { dt: dt.normalize(), ds: ds.normalize(), mid: K, end: T, clamped }
}
/** Rest forward direction of the head (horizontal vector from the head joint to the middle of the eyes; +Z when there are no eyes). */
export function headForward(rest: Rest): THREE.Vector3 {
  const e = rest.LeftEye && rest.RightEye && rest.Head
  if (!e) return new THREE.Vector3(0, 0, 1)
  const f = new THREE.Vector3((rest.LeftEye[0] + rest.RightEye[0]) / 2 - rest.Head[0], 0, (rest.LeftEye[2] + rest.RightEye[2]) / 2 - rest.Head[2])
  return f.lengthSq() < 1e-8 ? new THREE.Vector3(0, 0, 1) : f.normalize()
}
export type LookLimits = { neck: number; head: number; share: number } // degrees: max neck turn (vs chest), max head turn (vs neck); share = fraction of the turn the neck takes
export const LOOK_LIMITS: LookLimits = { neck: 40, head: 65, share: 0.4 }
const limitRel = (parent: THREE.Quaternion, child: THREE.Quaternion, maxDeg: number) => {
  const l = parent.clone().invert().multiply(child)
  if (l.w < 0) l.set(-l.x, -l.y, -l.z, -l.w)
  const ang = 2 * Math.acos(Math.min(1, l.w))
  if (ang > maxDeg * DEG) l.copy(new THREE.Quaternion().slerp(l, (maxDeg * DEG) / ang))
  return parent.clone().multiply(l)
}
/**
 * Turns neck and head so the face looks at `target`. fwd = current forward direction of the head (world), dc / dn / dh = world deltas of chest, neck, head.
 * The turn is shared between neck and head and each is limited (angles relative to their parent); `err` = degrees left to the wanted direction.
 */
export function solveLook(headPos: THREE.Vector3, target: THREE.Vector3, fwd: THREE.Vector3, dc: THREE.Quaternion, dn: THREE.Quaternion, dh: THREE.Quaternion, lim: LookLimits = LOOK_LIMITS) {
  const want = target.clone().sub(headPos)
  if (want.lengthSq() < 1e-8) return { dn: dn.clone(), dh: dh.clone(), err: 0 }
  want.normalize()
  const C = new THREE.Quaternion().setFromUnitVectors(fwd.clone().normalize(), want)
  const ang = 2 * Math.acos(Math.min(1, C.w))
  const id = new THREE.Quaternion()
  const frac = (x: number) => (ang > 1e-6 ? Math.min(1, x / ang) : 0)
  const total = Math.min(ang, (lim.neck + lim.head) * DEG)
  const nAng = Math.min(total * lim.share, lim.neck * DEG)
  const Cn = id.clone().slerp(C, frac(nAng))
  const Ch = id.clone().slerp(C, frac(Math.min(total - nAng, lim.head * DEG)))
  const n1 = limitRel(dc, Cn.clone().multiply(dn), lim.neck)
  const h1 = limitRel(n1, Ch.clone().multiply(Cn).multiply(dh), lim.head)
  const got = fwd.clone().normalize().applyQuaternion(h1.clone().multiply(dh.clone().invert()))
  return { dn: n1.normalize(), dh: h1.normalize(), err: Math.acos(clamp(got.dot(want), -1, 1)) / DEG }
}
