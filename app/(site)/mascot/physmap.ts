/**
 * PhysBone -> spring bone translation (pure data and maths: no three.js, so node can test it).
 *
 * Unity's VRChat PhysBones are exported by tools/unity/PhysBoneExport.cs as physbones.json (values in each bone's LOCAL Unity
 * space, NOT converted). The web runs @pixiv/three-vrm-springbone, so every PhysBone value is mapped onto its stiffness /
 * drag / gravity model (`jointBase`), and Unity positions are converted to glTF by `u2g` (the GLB comes out of UniGLTF with
 * InverseAxis X: local axes kept, X mirrored).
 *
 * Deliberately ignored PhysBone fields: stretch, maxStretch(+Curve), immobileType, integration/version, limitRotation and
 * bonesAsSpheres (no equivalent in the spring bone model; the look is tuned with the studio sliders instead).
 *
 * Without physbones.json the stage uses FALLBACK_RULES / FALLBACK_PRESETS / FALLBACK_COLLIDERS (bones found by name).
 */

export type V3 = [number, number, number]
export type Curve = [number, number][] | null
export type PbChain = {
  name: string; root: string; path?: string; ignore?: string[]; endpoint: V3 | null
  multiChild?: 'Ignore' | 'First' | 'Average' | string
  pull: number; spring: number; stiffness: number; gravity: number; gravityFalloff?: number
  immobile?: number; immobileType?: string; allowCollision?: boolean
  radius?: number; radiusCurve?: Curve; limitType?: 'None' | 'Angle' | 'Hinge' | 'Polar' | string
  maxAngleX?: number; maxAngleZ?: number; stretch?: number; maxStretch?: number
  pullCurve?: Curve; springCurve?: Curve; stiffnessCurve?: Curve; gravityCurve?: Curve; immobileCurve?: Curve
  maxAngleXCurve?: Curve; maxAngleZCurve?: Curve
  colliders: string[]; bones: string[]
}
export type PbCollider = { id: string; bone: string; bonePath?: string; shape: 'sphere' | 'capsule' | 'plane' | string; radius: number; height: number; position: V3; rotation: [number, number, number, number]; insideBounds?: boolean; bonesAsSpheres?: boolean }
export type PbJson = { version: 1; units?: string; outfit?: string; chains: PbChain[]; colliders: PbCollider[]; /** VRChat constraints the glTF lost (constraints.ts) */ constraints?: import('./constraints').PbConstraint[] }
export type HairTune = { on: boolean; stiffness: number; gravity: number; drag: number; wind: number; radius: number }
export const HAIR_TUNE_DEFAULT: HairTune = { on: true, stiffness: 1, gravity: 1, drag: 1, wind: 0.45, radius: 1 }
export const TUNE_RANGE = { stiffness: [0.25, 3], gravity: [0, 3], drag: [0.25, 2], wind: [0, 1], radius: [0, 2] } as const
/** Spring-bone base values of one joint (before HairTune). */
export type JointBase = { stiffness: number; drag: number; gravityPower: number; gravitySign: 1 | -1; hitRadius: number; immobile: number; maxAngle: number /* radians, 0 = none */ }

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n))

export function isPbJson(x: unknown): x is PbJson {
  const o = x as { version?: unknown; chains?: unknown; colliders?: unknown } | null
  return !!o && typeof o === 'object' && o.version === 1 && Array.isArray(o.chains) && Array.isArray(o.colliders)
}

/** VRChat curves are multipliers over the chain (t 0 = root, 1 = tip). Missing curve = 1; linear between points, clamped outside. */
export function curveAt(c: Curve | undefined, t: number): number {
  if (!c || c.length === 0) return 1
  const p = [...c].sort((a, b) => a[0] - b[0])
  if (t <= p[0][0]) return p[0][1]
  const last = p[p.length - 1]
  if (t >= last[0]) return last[1]
  for (let i = 1; i < p.length; i++) {
    if (t <= p[i][0]) {
      const [t0, v0] = p[i - 1]
      const [t1, v1] = p[i]
      return t1 === t0 ? v1 : v0 + ((v1 - v0) * (t - t0)) / (t1 - t0)
    }
  }
  return last[1]
}

export function jointBase(ch: PbChain, t: number, rootScale: number): JointBase {
  const pull = ch.pull * curveAt(ch.pullCurve, t)
  const spring = ch.spring * curveAt(ch.springCurve, t)
  const stiff = ch.stiffness * curveAt(ch.stiffnessCurve, t)
  const grav = ch.gravity * curveAt(ch.gravityCurve, t)
  const immobile = (ch.immobile ?? 0) * curveAt(ch.immobileCurve, t)
  const ax = (ch.maxAngleX ?? 0) * curveAt(ch.maxAngleXCurve, t)
  const az = (ch.maxAngleZ ?? 0) * curveAt(ch.maxAngleZCurve, t)
  const lt = ch.limitType ?? 'None'
  const deg = lt === 'None' ? 0 : lt === 'Polar' ? Math.max(ax, az) : ax
  return {
    stiffness: clamp(0.3 + 2.5 * pull + 1.5 * stiff, 0.1, 4),
    drag: clamp(0.75 - 0.9 * spring, 0.05, 0.9),
    gravityPower: clamp(Math.abs(grav) * 1.2 * (1 - 0.6 * (ch.gravityFalloff ?? 0)), 0, 1.2),
    gravitySign: grav < 0 ? -1 : 1,
    hitRadius: Math.max(0, (ch.radius ?? 0) * curveAt(ch.radiusCurve, t) * rootScale),
    immobile: clamp(immobile, 0, 1),
    maxAngle: (clamp(deg, 0, 180) * Math.PI) / 180,
  }
}

/** Per-step drag so the inertia is the same at 30, 60 or 144 Hz (the library's drag is per call). */
export const dragForStep = (drag60: number, h: number): number => 1 - (1 - clamp(drag60, 0, 0.95)) ** (h * 60)

/** Unity local vector -> glTF local (X mirrored). */
export const u2g = (v: V3): V3 => [-v[0], v[1], v[2]]

/** Rotates v by the Unity quaternion q: v + 2w(q x v) + 2 q x (q x v). */
export function rotU(q: [number, number, number, number], v: V3): V3 {
  const [x, y, z, w] = q
  const cx = y * v[2] - z * v[1]
  const cy = z * v[0] - x * v[2]
  const cz = x * v[1] - y * v[0]
  const dx = y * cz - z * cy
  const dy = z * cx - x * cz
  const dz = x * cy - y * cx
  return [v[0] + 2 * (w * cx + dx), v[1] + 2 * (w * cy + dy), v[2] + 2 * (w * cz + dz)]
}

/** Capsule ends in glTF bone-local space (the collider's local Y is its axis, `height` includes the caps). */
export function capsuleEnds(c: PbCollider): { a: V3; b: V3 } {
  const half = Math.max(0, c.height / 2 - c.radius)
  const lo = rotU(c.rotation, [0, -half, 0])
  const hi = rotU(c.rotation, [0, half, 0])
  const p = c.position
  return { a: u2g([p[0] + lo[0], p[1] + lo[1], p[2] + lo[2]]), b: u2g([p[0] + hi[0], p[1] + hi[1], p[2] + hi[2]]) }
}

export const planeNormal = (c: PbCollider): V3 => u2g(rotU(c.rotation, [0, 1, 0]))

// ---- fallback (no physbones.json): chains found by the node's original name -------------------------------------------------

export type Preset = 'long' | 'bangs' | 'ribbon' | 'ear'
export const FALLBACK_RULES: { re: RegExp; preset: Preset }[] = [
  { re: /^backroot(\$|$)/, preset: 'long' },
  { re: /^side root (L|R)(\$|$)/, preset: 'long' },
  { re: /^side root low (L|R)(\$|$)/, preset: 'long' },
  { re: /^ring root(\$|$)/, preset: 'long' },
  { re: /^flont root(\$|$)/, preset: 'bangs' },
  { re: /^Head_ribbon_root(\$|$)/, preset: 'ribbon' },
  { re: /^Ribbon_root(\$|$)/, preset: 'ribbon' },
  { re: /^ear\.001\.(L|R)$/, preset: 'ear' },
]

type PresetBase = Omit<PbChain, 'name' | 'root' | 'path' | 'bones' | 'endpoint'>
const preset = (p: { pull: number; spring: number; stiffness: number; gravity: number; gravityFalloff: number; immobile: number; radius: number; maxAngleX: number; colliders: string[] }): PresetBase => ({
  ...p,
  multiChild: 'Ignore',
  limitType: 'Angle',
  allowCollision: p.colliders.length > 0,
  radiusCurve: null, pullCurve: null, springCurve: null, stiffnessCurve: null, gravityCurve: null, immobileCurve: null, maxAngleXCurve: null, maxAngleZCurve: null,
})
export const FALLBACK_PRESETS: Record<Preset, PresetBase> = {
  long: preset({ pull: 0.2, spring: 0.2, stiffness: 0.2, gravity: 0.1, gravityFalloff: 0.5, immobile: 0.3, radius: 0.012, maxAngleX: 60, colliders: ['head', 'neck', 'chest', 'hips', 'shoulderL', 'shoulderR'] }),
  bangs: preset({ pull: 0.35, spring: 0.15, stiffness: 0.35, gravity: 0.05, gravityFalloff: 0.5, immobile: 0.5, radius: 0.008, maxAngleX: 35, colliders: ['head'] }),
  ribbon: preset({ pull: 0.15, spring: 0.35, stiffness: 0.1, gravity: 0.15, gravityFalloff: 0, immobile: 0.2, radius: 0.01, maxAngleX: 70, colliders: ['head', 'neck', 'chest'] }),
  ear: preset({ pull: 0.5, spring: 0.3, stiffness: 0.6, gravity: 0, gravityFalloff: 0, immobile: 0.6, radius: 0, maxAngleX: 20, colliders: [] }),
}

export type FbCollider = {
  id: string
  bone: string // humanoid key ('Head', 'Neck', 'UpperChest', 'Hips', 'LeftUpperArm'...)
  alt?: string // humanoid key used when `bone` does not exist
  shape: 'sphere' | 'capsule'
  a: V3 // world-axis offset from the bone's world position: sphere centre, or capsule first end
  b?: V3 // capsule second end, same reference
  toBone?: string // capsule: second end = world position of this humanoid bone (excludes b)
  r: number
}
export const FALLBACK_COLLIDERS: FbCollider[] = [
  { id: 'head', bone: 'Head', shape: 'sphere', a: [0, 0.075, -0.005], r: 0.085 },
  { id: 'neck', bone: 'Neck', shape: 'capsule', a: [0, 0, 0], toBone: 'Head', r: 0.035 },
  { id: 'chest', bone: 'UpperChest', alt: 'Chest', shape: 'capsule', a: [0, -0.06, -0.01], b: [0, 0.1, -0.01], r: 0.085 },
  { id: 'hips', bone: 'Hips', shape: 'sphere', a: [0, 0, -0.01], r: 0.1 },
  { id: 'shoulderL', bone: 'LeftUpperArm', shape: 'sphere', a: [0, 0, 0], r: 0.045 },
  { id: 'shoulderR', bone: 'RightUpperArm', shape: 'sphere', a: [0, 0, 0], r: 0.045 },
]
/** Colliders kept at quality level 2 (lite physics). */
export const LITE_COLLIDERS = ['head', 'neck']
