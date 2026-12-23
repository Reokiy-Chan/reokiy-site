import * as THREE from 'three'
import type { ClipData, ClipSeq, Pose } from './director'

// Procedural "life" for the Airi mascot: arms-down rest pose, breathing, sway, blink, head/neck look-at,
// and named intro poses (holdSign, leanIn, tapGlass, flail, stareTry, boopBack).
// Bones are resolved through the Unity-humanoid map in scene.userData.humanoid (the rig's own bone names differ).
// All motion is applied as WORLD-space deltas on top of each bone's rest quaternion, so it does not depend on
// the bone's local axes (unknown for this export).

export type Life = { update(dt: number, pointer: { x: number; y: number } | null, headYaw?: number): void; setPose(p: Pose): void; play(s: ClipSeq | null): void }

const DEG = Math.PI / 180
const X = new THREE.Vector3(1, 0, 0)
const Y = new THREE.Vector3(0, 1, 0)
const Z = new THREE.Vector3(0, 0, 1)

const ARM_DROP = 70 * DEG
const ELBOW_BEND = 10 * DEG
const BREATH = { amp: 0.012, period: 4 }
const SWAY = { amp: 1.5 * DEG, period: 7 }
const LOOK = { yaw: 35 * DEG, pitch: 20 * DEG, headShare: 0.6, smooth: 0.25 }
// pose blending: critically damped weight per pose; flail snaps in faster
const POSE_BLEND = 0.25
const FLAIL_BLEND = 0.08
const BLINK = { close: 0.06, hold: 0.04, open: 0.09, min: 2, max: 6 }

function resolve(root: THREE.Object3D, name: string): THREE.Object3D | null {
  const map = root.userData.humanoid as Record<string, string> | undefined
  const node = map?.[name]
  if (!node) return null
  // GLTFLoader sanitizes node names (spaces -> underscores)
  return root.getObjectByName(node) ?? root.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(node)) ?? null
}

const _pq = new THREE.Quaternion()
const _dq = new THREE.Quaternion()
/** local = parentWorld^-1 * worldDelta * parentWorld * base */
function setWorldDelta(bone: THREE.Object3D, base: THREE.Quaternion, worldDelta: THREE.Quaternion) {
  bone.parent?.updateWorldMatrix(true, false)
  if (bone.parent) bone.parent.getWorldQuaternion(_pq)
  else _pq.identity()
  _dq.copy(_pq).invert().multiply(worldDelta).multiply(_pq)
  bone.quaternion.copy(_dq).multiply(base)
}

type Side = 'Left' | 'Right'
type Put = (name: string, ...rots: [THREE.Vector3, number][]) => void
type Builder = (t: number, put: Put, s: (side: Side) => number) => void
const SIDES: Side[] = ['Left', 'Right']
const ROLE_POSES = new Set<string>(['runSkid', 'dropSquash', 'rideIn', 'outOfBreath', 'walkOff', 'sleepTurntable', 'yawnArrive', 'takeTag', 'readTag', 'ladderDown', 'countCash', 'slamDrawer', 'staple', 'dozeCounter', 'crank', 'catchCapsule', 'openCapsule', 'magnifier', 'digDome', 'kickCrank', 'rollAway', 'reachRow', 'plugCord', 'paperPlane', 'footFlick', 'cheekyCover', 'blush', 'holdCup', 'backAlready', 'sitWave', 'knockScreen', 'hangNav', 'dropFall', 'fishHold', 'fishWind', 'fishCast', 'fishReel', 'throwWind', 'throwIt', 'famShiro', 'famScarlet', 'famSakura'])
const POSE_BONES = ['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'LeftUpperArm', 'RightUpperArm', 'LeftLowerArm', 'RightLowerArm', 'LeftUpperLeg', 'RightUpperLeg', 'LeftLowerLeg', 'RightLowerLeg', 'LeftHand', 'RightHand']

export function createLife(root: THREE.Object3D, opts: { reduced: boolean }): Life {
  root.updateMatrixWorld(true)
  const bone = (n: string) => resolve(root, n)

  // T-pose world rotation of every humanoid bone, captured once (mocap clips are deltas over it)
  const hum = (root.userData.humanoid ?? {}) as Record<string, string>
  if (!root.userData.tposeW) {
    const m: Record<string, number[]> = {}
    for (const n of Object.keys(hum)) {
      const o = resolve(root, n)
      if (o) m[n] = o.getWorldQuaternion(new THREE.Quaternion()).toArray()
    }
    root.userData.tposeW = m
  }
  const tposeW = root.userData.tposeW as Record<string, number[]>
  const hipsRestLocal0 = resolve(root, 'Hips')?.position.clone()
  const hipsRestWorld0 = resolve(root, 'Hips')?.getWorldPosition(new THREE.Vector3())

  // ---- rest pose: arms down (world-space swing about Z, direction taken from the upper->lower arm vector)
  const lowerPos = new THREE.Vector3()
  const upperPos = new THREE.Vector3()
  for (const side of root.userData.restPosed ? [] : ['Left', 'Right']) {
    const upper = bone(`${side}UpperArm`)
    const lower = bone(`${side}LowerArm`)
    if (!upper) continue
    if (lower) {
      upper.getWorldPosition(upperPos)
      lower.getWorldPosition(lowerPos)
      const dx = lowerPos.x - upperPos.x
      const angle = (dx >= 0 ? -1 : 1) * ARM_DROP
      swing(upper, Z, angle)
    }
    root.updateMatrixWorld(true)
    if (lower) swing(lower, X, -ELBOW_BEND) // forward bend (hand moves toward +Z)
    root.updateMatrixWorld(true)
  }

  root.userData.restPosed = true
  const hips = bone('Hips')
  const chest = bone('Chest')
  const chestScale = chest?.scale.clone()

  // rest quaternions of every bone we move (captured after the rest pose above)
  const bones = new Map<string, THREE.Object3D>()
  const bases = new Map<string, THREE.Quaternion>()
  for (const n of POSE_BONES) {
    const b = bone(n)
    if (b) {
      bones.set(n, b)
      bases.set(n, b.quaternion.clone())
    }
  }

  // ---- poses: world-space deltas over the rest pose, blended by per-pose weights.
  // +1 for the arm on screen right (world +X), so poses mirror correctly whatever the rig's handedness.
  const sideSign = (side: Side) => {
    const u = bone(`${side}UpperArm`)
    const h = hips ?? chest
    if (!u || !h) return side === 'Left' ? 1 : -1
    return u.getWorldPosition(new THREE.Vector3()).x >= h.getWorldPosition(new THREE.Vector3()).x ? 1 : -1
  }
  const signs: Record<Side, number> = { Left: sideSign('Left'), Right: sideSign('Right') }
  const sideFn = (side: Side) => signs[side]
  const rightArm: Side = signs.Right > 0 ? 'Right' : 'Left' // holds the sign, taps the glass

  const lean: Builder = (_t, put, s) => {
    put('Spine', [X, 10 * DEG])
    put('Chest', [X, 8 * DEG])
    put('Head', [X, -28 * DEG]) // net: looks up into the lens despite the lean
    for (const side of SIDES) {
      put(`${side}UpperArm`, [X, -62 * DEG], [Z, s(side) * -14 * DEG])
      put(`${side}LowerArm`, [X, -95 * DEG])
    }
  }
  const stare: Builder = (t, put, s) => {
    // looks at the camera, reaches a hand toward the screen, hesitates, pulls back (4.5 s loop)
    const p = (t % 4.5) / 4.5
    const ss = (x: number) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c) }
    const reach = ss((p - 0.25) / 0.2) * (1 - ss((p - 0.8) / 0.15))
    const e = reach * (1 - 0.35 * Math.sin(Math.min(1, Math.max(0, (p - 0.5) / 0.2)) * Math.PI))
    put(`${rightArm}UpperArm`, [X, -82 * e * DEG], [Y, s(rightArm) * -35 * e * DEG])
    put(`${rightArm}LowerArm`, [X, -20 * e * DEG])
    put('Head', [X, 4 * e * DEG])
  }
  // once-poses read the time since they were asked for
  let poseT = 0
  const since = () => time - poseT
  const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
  const ss = (x: number) => { const c = clamp01(x); return c * c * (3 - 2 * c) }
  const builders: Record<Exclude<Pose, 'idle'>, Builder> = {
    holdSign(_t, put, s) {
      // presents the sign: arm toward the sign (screen right) lifted out, the other hand resting at the hip
      const other: Side = rightArm === 'Right' ? 'Left' : 'Right'
      put(`${rightArm}UpperArm`, [Z, s(rightArm) * 52 * DEG], [X, -20 * DEG])
      put(`${rightArm}LowerArm`, [X, -25 * DEG])
      put(`${other}UpperArm`, [Z, s(other) * -6 * DEG])
      put(`${other}LowerArm`, [X, -75 * DEG])
      put('Head', [Z, -8 * DEG])
    },
    leanIn: lean,
    tapGlass(t, put, s) {
      lean(t, put, s)
      const knock = Math.max(0, Math.sin((t / 0.18) * Math.PI * 2)) // 0.18 s knock cycle
      put(`${rightArm}UpperArm`, [X, -95 * DEG], [Z, s(rightArm) * -6 * DEG])
      put(`${rightArm}LowerArm`, [X, (-30 + 22 * knock) * DEG])
    },
    knockScreen(t, put, s) {
      // close-up, leaning to the glass: one fist knocks in bursts, the other hand rests, head tilted to listen
      const burst = Math.max(0, Math.sin(t * 3.4)) // two knocks, a beat, repeat
      const hit = Math.max(0, Math.sin((t / 0.16) * Math.PI * 2)) * burst
      put('Spine', [X, 10 * DEG])
      put('Head', [X, -8 * DEG], [Z, s(rightArm) * 7 * DEG])
      put(`${rightArm}UpperArm`, [X, -100 * DEG], [Z, s(rightArm) * -8 * DEG])
      put(`${rightArm}LowerArm`, [X, (-40 + 28 * hit) * DEG])
      const other: Side = rightArm === 'Right' ? 'Left' : 'Right'
      put(`${other}UpperArm`, [Z, s(other) * -6 * DEG])
      put(`${other}LowerArm`, [X, -50 * DEG])
    },
    hangNav(t, put, s) {
      // hangs from the nav by both hands: arms straight up, body swaying, legs trailing the swing
      const sw = Math.sin(t * 2.4)
      put('Hips', [Z, 3 * DEG * sw])
      put('Spine', [Z, -2 * DEG * sw])
      put('Head', [X, -6 * DEG], [Z, -2 * DEG * sw])
      for (const side of SIDES) {
        put(`${side}UpperArm`, [Z, s(side) * 168 * DEG])
        put(`${side}LowerArm`, [X, ELBOW_BEND], [Z, s(side) * 6 * DEG])
        put(`${side}UpperLeg`, [Z, s(side) * (3 + 2 * sw) * DEG], [X, (7 + s(side) * 5 * sw) * DEG])
        put(`${side}LowerLeg`, [X, (24 + s(side) * (8 + 4 * sw)) * DEG])
      }
    },
    dropFall(t, put, s) {
      // lets go: arms flung up, legs kicking
      const flap = 18 * DEG * Math.sin(t * 7 * Math.PI * 2)
      for (const side of SIDES) {
        put(`${side}UpperArm`, [Z, s(side) * (140 * DEG + flap)])
        put(`${side}UpperLeg`, [Z, s(side) * 14 * DEG], [X, (-18 + 12 * Math.sin(t * 9)) * DEG])
      }
      put('Head', [X, -14 * DEG])
    },
    flail(t, put, s) {
      const flap = 25 * DEG * Math.sin(t * 6 * Math.PI * 2)
      for (const side of SIDES) {
        put(`${side}UpperArm`, [Z, s(side) * (120 * DEG + flap)])
        put(`${side}UpperLeg`, [Z, s(side) * 20 * DEG])
      }
      put('Head', [X, -15 * DEG])
    },
    stareTry: stare,
    leanSign(t, put, s) {
      // rests on the sign: body rolls toward it (screen right), elbow on it, the free hand waves slowly
      const free: Side = rightArm === 'Right' ? 'Left' : 'Right'
      const w = Math.sin(t * 2.4)
      put('Hips', [Z, s(rightArm) * -7 * DEG])
      put('Spine', [Z, s(rightArm) * -10 * DEG])
      put('Chest', [Z, s(rightArm) * -10 * DEG])
      put('Head', [Z, s(rightArm) * 14 * DEG])
      put(`${rightArm}UpperArm`, [Z, s(rightArm) * 34 * DEG], [X, -25 * DEG])
      put(`${rightArm}LowerArm`, [X, -85 * DEG])
      put(`${free}UpperArm`, [Z, s(free) * (112 * DEG + 6 * DEG * w)])
      put(`${free}LowerArm`, [Z, s(free) * 38 * DEG * Math.sin(t * 4.8)])
    },
    pressGlass(t, put, s) {
      // both palms flat on the glass, cheek-squish lean that breathes slowly
      const sq = 0.5 + 0.5 * Math.sin(t * 1.1)
      put('Spine', [X, (12 + 6 * sq) * DEG])
      put('Chest', [X, (8 + 5 * sq) * DEG])
      put('Head', [X, (-22 + 4 * sq) * DEG], [Z, -10 * DEG])
      for (const side of SIDES) {
        put(`${side}UpperArm`, [X, -70 * DEG], [Z, s(side) * -24 * DEG])
        put(`${side}LowerArm`, [X, -95 * DEG])
        put(`${side}Hand`, [Y, s(side) * 75 * DEG]) // palm turned flat to the glass
      }
    },
    waveGlass(t, put, s) {
      // big friendly wave from the side
      const w: Side = rightArm === 'Right' ? 'Left' : 'Right' // she peeks in from the right edge, so the inner arm waves
      lean(t, put, s)
      put('Head', [X, -20 * DEG], [Z, s(w) * -9 * DEG])
      put(`${w}UpperArm`, [X, 28 * DEG], [Z, s(w) * 66 * DEG])
      put(`${w}LowerArm`, [Z, s(w) * (104 + 26 * Math.sin(t * 9)) * DEG])
    },
    sitLogo(t, put, s) {
      // sits on the logo: thighs forward, shins dangling and swinging, one hand reaching at the viewer
      put('Spine', [X, -4 * DEG])
      for (const side of SIDES) {
        put(`${side}UpperLeg`, [X, -88 * DEG], [Z, s(side) * -4 * DEG])
        put(`${side}LowerLeg`, [X, (82 + 18 * Math.sin(t * 2.6 + (side === rightArm ? 0 : Math.PI))) * DEG])
      }
      stare(t, put, s)
    },
    rubHead(t, put, s) {
      // hand on the head, rubbing the bump
      put('Head', [X, 10 * DEG], [Z, s(rightArm) * -7 * DEG])
      put(`${rightArm}UpperArm`, [Z, s(rightArm) * 135 * DEG], [X, -20 * DEG])
      put(`${rightArm}LowerArm`, [Z, s(rightArm) * (100 + 9 * Math.sin(t * 9)) * DEG])
    },
    waveHero(t, put, s) {
      put('Head', [Z, s(rightArm) * -6 * DEG])
      put(`${rightArm}UpperArm`, [Z, s(rightArm) * (138 * DEG + 7 * DEG * Math.sin(t * 5))])
      put(`${rightArm}LowerArm`, [Z, s(rightArm) * 30 * DEG * Math.sin(t * 9)])
    },
    boopBack(t, put, s) {
      // head snaps back, arms fly up, the whole body tips backwards
      put('Hips', [X, -14 * DEG])
      put('Spine', [X, -18 * DEG])
      put('Chest', [X, -12 * DEG])
      put('Head', [X, -32 * DEG])
      for (const side of SIDES) put(`${side}UpperArm`, [Z, s(side) * (140 * DEG + 12 * DEG * Math.sin(t * 14))])
    },
    // ---- section-role poses (procedural placeholders until mocap). ▶ poses read since() and hold their last frame
    runSkid(_t, put, s) {
      const u = since() / 1.5
      const k = ss((u - 0.55) / 0.15) // 0 running, 1 skidding
      const st = Math.sin(since() * 16) * (1 - k)
      put('Spine', [X, (14 - 22 * k) * DEG])
      put('Hips', [X, (6 - 10 * k) * DEG])
      for (const side of SIDES) {
        const ph = side === rightArm ? 1 : -1
        put(`${side}UpperLeg`, [X, -45 * st * ph * DEG], [Z, s(side) * 22 * k * DEG])
        put(`${side}LowerLeg`, [X, (30 + 25 * st * -ph) * (1 - k) * DEG])
        put(`${side}UpperArm`, [X, -35 * st * -ph * (1 - k) * DEG], [Z, s(side) * (10 + 55 * k) * DEG])
        put(`${side}LowerArm`, [X, -70 * (1 - k) * DEG])
      }
      put('Head', [X, -8 * k * DEG])
    },
    dropSquash(_t, put, s) {
      const u = since() / 1
      const fall = 1 - ss((u - 0.35) / 0.1)
      const crouch = ss((u - 0.35) / 0.1) * (1 - ss((u - 0.65) / 0.2))
      const up = ss((u - 0.65) / 0.2)
      put('Spine', [X, 22 * crouch * DEG])
      put('Head', [X, (-10 * crouch + 8 * fall) * DEG])
      for (const side of SIDES) {
        put(`${side}UpperLeg`, [X, (-18 * fall - 62 * crouch) * DEG], [Z, s(side) * 10 * crouch * DEG])
        put(`${side}LowerLeg`, [X, (8 * fall + 105 * crouch) * DEG])
        put(`${side}UpperArm`, [Z, s(side) * (70 * fall + 25 * crouch + 105 * up) * DEG], [X, -15 * crouch * DEG])
      }
    },
    rideIn(_t, put, s) {
      const u = since() / 2
      const hop = ss((u - 0.72) / 0.18)
      const glide = Math.sin(since() * 2.2)
      put('Hips', [Z, s(rightArm) * -5 * glide * (1 - hop) * DEG])
      put('Spine', [X, (8 - 14 * hop) * DEG])
      for (const side of SIDES) {
        put(`${side}UpperLeg`, [X, -85 * (1 - hop) * DEG], [Z, s(side) * -3 * DEG])
        put(`${side}LowerLeg`, [X, 80 * (1 - hop) * DEG])
        put(`${side}UpperArm`, [X, -50 * (1 - hop) * DEG], [Z, s(side) * (-8 + 85 * hop) * DEG])
        put(`${side}LowerArm`, [X, -55 * (1 - hop) * DEG])
      }
    },
    outOfBreath(_t, put, s) {
      const u = since() / 2
      const up = ss((u - 0.55) / 0.2)
      const pant = Math.sin(since() * 11) * (1 - 0.6 * up)
      const free: Side = rightArm === 'Right' ? 'Left' : 'Right'
      put('Spine', [X, (36 + 4 * pant) * DEG])
      put('Chest', [X, 6 * pant * DEG])
      put('Head', [X, (-12 + 4 * pant) * DEG])
      for (const side of SIDES) {
        put(`${side}UpperLeg`, [X, -14 * DEG])
        put(`${side}LowerLeg`, [X, 14 * DEG])
        put(`${side}UpperArm`, [X, -55 * DEG], [Z, s(side) * -5 * DEG])
        put(`${side}LowerArm`, [X, -12 * DEG])
      }
      // one finger up: the free arm lifts ("wait up")
      put(`${free}UpperArm`, [X, (-55 + 55 * up) * DEG], [Z, s(free) * (-5 + 125 * up) * DEG])
      put(`${free}LowerArm`, [Z, s(free) * 8 * up * Math.sin(since() * 8) * DEG])
    },
    walkOff(_t, put, s) {
      const u = since() / 2
      const turn = ss(u / 0.3)
      const walk = Math.sin(since() * 7) * turn
      const wave = ss((u - 0.55) / 0.15)
      put('Hips', [Y, 82 * turn * DEG])
      put('Head', [Y, -70 * wave * DEG])
      put('Spine', [X, 4 * DEG])
      for (const side of SIDES) {
        const ph = side === rightArm ? 1 : -1
        put(`${side}UpperLeg`, [X, -28 * walk * ph * DEG])
        put(`${side}LowerLeg`, [X, (6 + 20 * Math.max(0, walk * -ph)) * turn * DEG])
        put(`${side}UpperArm`, [X, 22 * walk * ph * DEG])
      }
      put(`${rightArm}UpperArm`, [Z, s(rightArm) * (6 + 130 * wave) * DEG])
      put(`${rightArm}LowerArm`, [Z, s(rightArm) * 28 * wave * Math.sin(since() * 9) * DEG])
    },
    sleepTurntable(t, put, s) {
      const br = Math.sin(t * 1.5)
      put('Hips', [Z, s(rightArm) * 78 * DEG], [X, 6 * DEG])
      put('Spine', [X, (30 + 2 * br) * DEG], [Z, s(rightArm) * 8 * DEG])
      put('Head', [Z, s(rightArm) * -8 * DEG], [X, 18 * DEG])
      for (const side of SIDES) {
        put(`${side}UpperLeg`, [X, -85 * DEG], [Z, s(side) * -6 * DEG])
        put(`${side}LowerLeg`, [X, 105 * DEG])
        put(`${side}UpperArm`, [X, -60 * DEG], [Z, s(side) * -22 * DEG])
        put(`${side}LowerArm`, [X, -95 * DEG])
      }
    },
    yawnArrive(_t, put, s) {
      const u = since() / 2.5
      const walk = Math.sin(since() * 6) * (1 - ss((u - 0.35) / 0.1))
      const yawn = ss((u - 0.4) / 0.12) * (1 - ss((u - 0.8) / 0.12))
      const rub = 1 - ss((u - 0.38) / 0.08)
      for (const side of SIDES) {
        const ph = side === rightArm ? 1 : -1
        put(`${side}UpperLeg`, [X, -22 * walk * ph * DEG])
        put(`${side}LowerLeg`, [X, (4 + 16 * Math.max(0, walk * -ph)) * DEG])
        put(`${side}UpperArm`, [Z, s(side) * 150 * yawn * DEG])
      }
      put(`${rightArm}UpperArm`, [X, -110 * rub * DEG], [Z, s(rightArm) * -8 * rub * DEG])
      put(`${rightArm}LowerArm`, [X, (-118 + 10 * Math.sin(since() * 10)) * rub * DEG])
      put('Spine', [X, (6 * (1 - yawn) - 10 * yawn) * DEG])
      put('Head', [X, (14 * rub - 26 * yawn) * DEG])
    },
    takeTag(_t, put, s) {
      const u = since() / 1.5
      const reach = ss(u / 0.35) * (1 - ss((u - 0.55) / 0.25))
      const face = ss((u - 0.55) / 0.25)
      put(`${rightArm}UpperArm`, [Z, s(rightArm) * 165 * reach * DEG], [X, (-90 * face - 10 * reach) * DEG])
      put(`${rightArm}LowerArm`, [X, -112 * face * DEG])
      put('Head', [X, (-18 * reach + 16 * face) * DEG])
      put('Spine', [X, -4 * reach * DEG])
    },
    readTag(_t, put, s) {
      const u = since() / 2
      const place = ss((u - 0.72) / 0.15)
      const nod = Math.sin(clamp01((u - 0.4) / 0.25) * Math.PI * 2) * 7
      for (const side of SIDES) {
        put(`${side}UpperArm`, [X, (-68 + 22 * place) * DEG], [Z, s(side) * -14 * DEG])
        put(`${side}LowerArm`, [X, (-100 + 50 * place) * DEG])
      }
      put('Spine', [X, (6 + 8 * place) * DEG])
      put('Head', [X, (24 + nod) * DEG])
    },
    ladderDown(t, put, s) {
      const sw = Math.sin(t * 5)
      for (const side of SIDES) {
        const ph = side === rightArm ? 1 : -1
        put(`${side}UpperArm`, [Z, s(side) * (118 + 20 * sw * ph) * DEG], [X, -18 * DEG])
        put(`${side}LowerArm`, [X, -15 * DEG])
        put(`${side}UpperLeg`, [X, (-38 - 30 * sw * -ph) * DEG])
        put(`${side}LowerLeg`, [X, (50 + 40 * sw * -ph) * DEG])
      }
      put('Spine', [X, 5 * DEG])
      put('Head', [X, (-8 + 3 * sw) * DEG])
    },
    countCash(t, put, s) {
      const a = Math.sin(t * 8)
      put('Spine', [X, 8 * DEG])
      put('Head', [X, 22 * DEG], [Y, 5 * Math.sin(t * 3) * DEG])
      for (const side of SIDES) {
        const ph = side === rightArm ? 1 : -1
        put(`${side}UpperArm`, [X, -52 * DEG], [Z, s(side) * -12 * DEG])
        put(`${side}LowerArm`, [X, (-100 + 8 * a * ph) * DEG])
      }
    },
    slamDrawer(_t, put, s) {
      const u = since() / 1
      const push = ss(u / 0.3) * (1 - ss((u - 0.45) / 0.15))
      const look = ss((u - 0.5) / 0.2)
      put('Spine', [X, 22 * push * DEG])
      put('Head', [X, (6 * push - 18 * look) * DEG])
      for (const side of SIDES) {
        put(`${side}UpperArm`, [X, -(48 + 32 * push - 20 * look) * DEG], [Z, s(side) * -10 * DEG])
        put(`${side}LowerArm`, [X, -25 * DEG])
      }
    },
    staple(_t, put, s) {
      const u = since() / 1
      const raise = ss(u / 0.25)
      const press = Math.sin(clamp01((u - 0.2) / 0.25) * Math.PI)
      const nod = ss((u - 0.6) / 0.2)
      put(`${rightArm}UpperArm`, [X, (-90 * raise + 12 * press) * DEG], [Z, s(rightArm) * -6 * DEG])
      put(`${rightArm}LowerArm`, [X, (-30 * raise + 28 * press) * DEG])
      put('Spine', [X, (4 + 10 * press) * DEG])
      put('Head', [X, (8 * press + 10 * nod) * DEG])
    },
    dozeCounter(t, put, s) {
      const br = Math.sin(t * 1.3)
      put('Hips', [X, 4 * DEG])
      put('Spine', [X, (38 + 2 * br) * DEG])
      put('Head', [X, 42 * DEG], [Z, s(rightArm) * -12 * DEG])
      for (const side of SIDES) {
        put(`${side}UpperArm`, [X, -78 * DEG], [Z, s(side) * -32 * DEG])
        put(`${side}LowerArm`, [X, -100 * DEG])
      }
    },
    // ---- countdown room (seen only as her shadow): fishing and throwing, big readable silhouettes
    fishHold(t, put, s) {
      const bob = Math.sin(t * 2.4)
      put('Spine', [X, -3 * DEG])
      put('Head', [X, 10 * DEG])
      for (const side of SIDES) {
        put(`${side}UpperArm`, [X, (-52 + 2 * bob) * DEG], [Z, s(side) * -14 * DEG])
        put(`${side}LowerArm`, [X, -40 * DEG])
      }
    },
    fishWind(_t, put, s) {
      // rod back over the shoulder, weight on the back foot
      const u = ss(since() / 0.45)
      const back: Side = rightArm === 'Right' ? 'Right' : 'Left'
      put('Spine', [X, -12 * u * DEG], [Y, s(rightArm) * -18 * u * DEG])
      put('Head', [X, -6 * u * DEG])
      for (const side of SIDES) {
        put(`${side}UpperArm`, [X, (-52 - 100 * u) * DEG], [Z, s(side) * -14 * DEG])
        put(`${side}LowerArm`, [X, (-40 - 30 * u) * DEG])
      }
      put(`${back}UpperLeg`, [X, 10 * u * DEG])
    },
    fishCast(_t, put, s) {
      // the whip: everything snaps forward, front foot steps in
      const u = ss(since() / 0.22)
      const front: Side = rightArm === 'Right' ? 'Left' : 'Right'
      put('Spine', [X, (-12 + 24 * u) * DEG], [Y, s(rightArm) * -18 * (1 - u) * DEG])
      put('Head', [X, (-6 + 14 * u) * DEG])
      for (const side of SIDES) {
        put(`${side}UpperArm`, [X, (-152 + 112 * u) * DEG], [Z, s(side) * -14 * DEG])
        put(`${side}LowerArm`, [X, (-70 + 50 * u) * DEG])
      }
      put(`${front}UpperLeg`, [X, -18 * u * DEG])
      put(`${front}LowerLeg`, [X, 12 * u * DEG])
    },
    fishReel(t, put, s) {
      // leans back against the pull, braced legs, the reel hand cranks
      const tug = Math.max(0, Math.sin(t * 5.5))
      const front: Side = rightArm === 'Right' ? 'Left' : 'Right'
      put('Hips', [X, -6 * DEG])
      put('Spine', [X, (-14 - 6 * tug) * DEG])
      put('Chest', [X, -4 * DEG])
      put('Head', [X, 12 * DEG])
      for (const side of SIDES) {
        put(`${side}UpperArm`, [X, (-48 + 14 * tug) * DEG], [Z, s(side) * -10 * DEG])
        put(`${side}LowerArm`, [X, (-70 + 25 * tug) * DEG])
      }
      put(`${front}LowerArm`, [X, (-70 + 28 * Math.sin(t * 9)) * DEG])
      put(`${front}UpperLeg`, [X, -24 * DEG])
      put(`${front}LowerLeg`, [X, 14 * DEG])
      put(`${rightArm}UpperLeg`, [X, 12 * DEG])
    },
    throwWind(_t, put, s) {
      // arm cocked high behind the head, front knee up, twisted away
      const u = ss(since() / 0.4)
      const front: Side = rightArm === 'Right' ? 'Left' : 'Right'
      put(`${rightArm}UpperArm`, [X, -165 * u * DEG], [Z, s(rightArm) * 22 * u * DEG])
      put(`${rightArm}LowerArm`, [X, -70 * u * DEG])
      put(`${front}UpperArm`, [X, -60 * u * DEG], [Z, s(front) * 20 * u * DEG])
      put('Spine', [X, -10 * u * DEG], [Y, s(rightArm) * -25 * u * DEG])
      put(`${front}UpperLeg`, [X, -38 * u * DEG])
      put(`${front}LowerLeg`, [X, 50 * u * DEG])
    },
    throwIt(_t, put, s) {
      // release: the arm whips through, she follows through forward
      const u = ss(since() / 0.18)
      const front: Side = rightArm === 'Right' ? 'Left' : 'Right'
      put(`${rightArm}UpperArm`, [X, (-165 + 125 * u) * DEG], [Z, s(rightArm) * (22 - 32 * u) * DEG])
      put(`${rightArm}LowerArm`, [X, (-70 + 60 * u) * DEG])
      put(`${front}UpperArm`, [X, (-60 + 40 * u) * DEG], [Z, s(front) * 20 * DEG])
      put('Spine', [X, (-10 + 26 * u) * DEG], [Y, s(rightArm) * (-25 + 40 * u) * DEG])
      put('Head', [X, 10 * u * DEG])
      put(`${front}UpperLeg`, [X, (-38 + 16 * u) * DEG])
      put(`${front}LowerLeg`, [X, (50 - 40 * u) * DEG])
    },
    crank(t, put, s) {
      const a = t * Math.PI // 2 s per turn
      put('Spine', [X, 7 * DEG])
      put('Head', [X, 14 * DEG])
      for (const side of SIDES) {
        put(`${side}UpperArm`, [X, (-38 + 8 * Math.cos(a)) * DEG], [Z, s(side) * -10 * DEG])
        put(`${side}LowerArm`, [X, (-68 + 24 * Math.sin(a)) * DEG])
      }
      put('Chest', [Z, 3 * Math.sin(a) * DEG])
    },
    catchCapsule(_t, put, s) {
      const u = since() / 1.5
      const reach = ss(u / 0.3) * (1 - ss((u - 0.45) / 0.2))
      const cup = ss((u - 0.45) / 0.2)
      for (const side of SIDES) {
        put(`${side}UpperArm`, [X, (-110 * reach - 52 * cup) * DEG], [Z, s(side) * (-8 - 8 * cup) * DEG])
        put(`${side}LowerArm`, [X, (-20 * reach - 95 * cup) * DEG])
      }
      put('Head', [X, (-26 * reach + 24 * cup) * DEG])
      put('Spine', [X, 6 * cup * DEG])
    },
    openCapsule(_t, put, s) {
      const u = since() / 2
      const twist = ss(u / 0.15) * (1 - ss((u - 0.5) / 0.1))
      const show = ss((u - 0.55) / 0.2)
      for (const side of SIDES) {
        const ph = side === rightArm ? 1 : -1
        put(`${side}UpperArm`, [X, -62 * DEG], [Z, s(side) * -12 * DEG])
        put(`${side}LowerArm`, [X, -100 * DEG])
        put(`${side}Hand`, [Y, s(side) * ph * 50 * Math.sin(since() * 9) * twist * DEG])
      }
      put(`${rightArm}UpperArm`, [X, (-62 - 22 * show) * DEG], [Z, s(rightArm) * (-12 + 6 * show) * DEG])
      put(`${rightArm}LowerArm`, [X, (-100 + 38 * show) * DEG])
      put('Head', [X, (20 * twist - 4 * show) * DEG])
    },
    magnifier(t, put, s) {
      const free: Side = rightArm === 'Right' ? 'Left' : 'Right'
      put('Spine', [X, 14 * DEG])
      put('Head', [X, 8 * DEG], [Z, s(rightArm) * -8 * DEG], [Y, 16 * Math.sin(t * 2.1) * DEG])
      put(`${rightArm}UpperArm`, [X, -88 * DEG], [Z, s(rightArm) * -14 * DEG])
      put(`${rightArm}LowerArm`, [X, -108 * DEG])
      put(`${free}UpperArm`, [X, -35 * DEG], [Z, s(free) * -12 * DEG])
      put(`${free}LowerArm`, [X, -60 * DEG])
    },
    digDome(_t, put, s) {
      const u = since() / 2.5
      const pop = ss((u - 0.72) / 0.15)
      const dig = Math.sin(since() * 9) * (1 - pop)
      put('Spine', [X, (20 - 22 * pop) * DEG])
      put('Head', [X, (14 - 30 * pop) * DEG])
      for (const side of SIDES) {
        const ph = side === rightArm ? 1 : -1
        put(`${side}UpperLeg`, [X, -85 * DEG], [Z, s(side) * -4 * DEG])
        put(`${side}LowerLeg`, [X, 80 * DEG])
        put(`${side}UpperArm`, [X, (-48 + 22 * dig * ph) * (1 - pop) * DEG], [Z, s(side) * -12 * DEG])
        put(`${side}LowerArm`, [X, -35 * (1 - pop) * DEG])
      }
      put(`${rightArm}UpperArm`, [X, (-48 + 22 * dig) * (1 - pop) * DEG], [Z, s(rightArm) * (-12 + 142 * pop) * DEG])
    },
    kickCrank(t, put, s) {
      const kick = 0.5 + 0.5 * Math.sin(t * Math.PI * 2 - Math.PI / 2)
      const other: Side = rightArm === 'Right' ? 'Left' : 'Right'
      put('Spine', [X, -4 * DEG])
      for (const side of SIDES) {
        put(`${side}UpperLeg`, [X, -82 * DEG], [Z, s(side) * -4 * DEG])
        put(`${side}UpperArm`, [X, 18 * DEG], [Z, s(side) * -24 * DEG])
      }
      put(`${rightArm}LowerLeg`, [X, (20 + 90 * kick) * DEG])
      put(`${other}LowerLeg`, [X, 25 * DEG])
      put('Head', [X, -6 * DEG])
    },
    rollAway(_t, put, s) {
      const u = since() / 2
      const curl = ss(u / 0.2)
      const roll = ss((u - 0.15) / 0.8)
      put('Hips', [Z, s(rightArm) * -310 * roll * DEG])
      put('Spine', [X, 40 * curl * DEG])
      put('Head', [X, 30 * curl * DEG])
      for (const side of SIDES) {
        put(`${side}UpperLeg`, [X, -112 * curl * DEG])
        put(`${side}LowerLeg`, [X, 130 * curl * DEG])
        put(`${side}UpperArm`, [X, -70 * curl * DEG], [Z, s(side) * -18 * curl * DEG])
        put(`${side}LowerArm`, [X, -105 * curl * DEG])
      }
    },
    reachRow(_t, put, s) {
      const r = ss(since() / 0.4)
      const lf: Side = rightArm === 'Right' ? 'Left' : 'Right' // the arm on screen left
      put('Spine', [Z, s(rightArm) * 8 * r * DEG])
      put('Head', [Y, -20 * r * DEG])
      put(`${lf}UpperArm`, [Z, s(lf) * 58 * r * DEG], [X, -18 * r * DEG])
      put(`${lf}LowerArm`, [X, -18 * r * DEG])
      put(`${lf}Hand`, [Z, s(lf) * 6 * r * DEG])
    },
    plugCord(_t, put, s) {
      const u = since() / 1.5
      const pull = ss(u / 0.3) * (1 - ss((u - 0.45) / 0.2))
      const plug = ss((u - 0.45) / 0.2)
      put('Spine', [X, (8 + 6 * plug) * DEG])
      put('Head', [X, (-10 * pull + 18 * plug) * DEG])
      for (const side of SIDES) {
        put(`${side}UpperLeg`, [X, -85 * DEG])
        put(`${side}LowerLeg`, [X, 80 * DEG])
      }
      put(`${rightArm}UpperArm`, [Z, s(rightArm) * 130 * pull * DEG], [X, (-10 * pull - 88 * plug) * DEG])
      put(`${rightArm}LowerArm`, [X, (-30 * pull - 30 * plug) * DEG])
    },
    paperPlane(_t, put, s) {
      const u = since() / 2.5
      const fold = 1 - ss((u - 0.55) / 0.08)
      const wind = ss((u - 0.55) / 0.08) * (1 - ss((u - 0.7) / 0.05))
      const thr = ss((u - 0.7) / 0.1)
      const jit = Math.sin(since() * 12) * 7 * fold
      for (const side of SIDES) {
        put(`${side}UpperArm`, [X, -60 * fold * DEG], [Z, s(side) * -12 * fold * DEG])
        put(`${side}LowerArm`, [X, (-100 + jit) * fold * DEG])
      }
      put(`${rightArm}UpperArm`, [X, (-60 * fold + 40 * wind) * DEG], [Z, s(rightArm) * (-12 * fold + 40 * wind + 118 * thr) * DEG])
      put(`${rightArm}LowerArm`, [X, -30 * thr * DEG])
      put('Head', [X, (22 * fold - 28 * thr) * DEG], [Y, 14 * thr * DEG])
      put('Spine', [X, 8 * fold * DEG], [Z, s(rightArm) * 4 * thr * DEG])
    },
    footFlick(_t, put, s) {
      const u = since() / 1.5
      const flick = Math.sin(clamp01((u - 0.4) / 0.35) * Math.PI)
      put('Hips', [X, 82 * DEG])
      put('Head', [X, -68 * DEG])
      for (const side of SIDES) {
        put(`${side}UpperLeg`, [X, -12 * DEG], [Z, s(side) * 6 * DEG])
        put(`${side}LowerLeg`, [X, 38 * DEG])
        put(`${side}UpperArm`, [X, -55 * DEG], [Z, s(side) * -8 * DEG])
        put(`${side}LowerArm`, [X, -50 * DEG])
      }
      put(`${rightArm}LowerLeg`, [X, (38 + 70 * flick) * DEG])
    },
    cheekyCover(_t, put, s) {
      const u = since() / 1.5
      const cover = ss(u / 0.25)
      const peek = ss((u - 0.55) / 0.2)
      put(`${rightArm}UpperArm`, [X, (-108 + 8 * peek) * cover * DEG], [Z, s(rightArm) * -12 * cover * DEG])
      put(`${rightArm}LowerArm`, [X, (-122 + 14 * peek) * cover * DEG])
      put('Head', [Z, s(rightArm) * 8 * cover * DEG], [Y, s(rightArm) * -12 * peek * DEG])
      put('Spine', [X, 3 * DEG])
    },
    blush(t, put, s) {
      const sw = Math.sin(t * 2.2)
      for (const side of SIDES) {
        put(`${side}UpperArm`, [X, -82 * DEG], [Z, s(side) * 16 * DEG])
        put(`${side}LowerArm`, [X, -128 * DEG])
      }
      put('Head', [X, 8 * DEG], [Y, s(rightArm) * -26 * DEG], [Z, 5 * sw * DEG])
      put('Hips', [Z, 2 * sw * DEG])
    },
    holdCup(t, put, s) {
      const bob = Math.sin(t * 3)
      put('Spine', [X, 6 * DEG])
      put('Head', [X, 4 * DEG])
      for (const side of SIDES) {
        put(`${side}UpperArm`, [X, (-58 + 2 * bob) * DEG], [Z, s(side) * -10 * DEG])
        put(`${side}LowerArm`, [X, -82 * DEG])
        put(`${side}Hand`, [Y, s(side) * 30 * DEG])
      }
    },
    backAlready(_t, put, s) {
      const u = since() / 1.5
      const sur = ss(u / 0.2)
      put('Spine', [X, -5 * sur * DEG])
      put('Head', [X, -8 * sur * DEG], [Y, 4 * Math.sin(since() * 14) * sur * (1 - ss((u - 0.5) / 0.1)) * DEG])
      for (const side of SIDES) {
        put(`${side}UpperArm`, [Z, s(side) * 40 * sur * DEG])
        put(`${side}LowerArm`, [Z, s(side) * -100 * sur * DEG])
      }
    },
    // family sheet poses: a small head tilt as the fallback when no clip is assigned (/lab/anim > Family)
    famShiro(t, put) { put('Head', [Z, 4 * DEG * Math.sin(t * 1.4)]) },
    famScarlet(t, put) { put('Head', [Z, 4 * DEG * Math.sin(t * 1.4)]) },
    famSakura(t, put) { put('Head', [Z, 4 * DEG * Math.sin(t * 1.4)]) },
    sitWave(t, put, s) {
      for (const side of SIDES) {
        put(`${side}UpperLeg`, [X, -88 * DEG], [Z, s(side) * -3 * DEG])
        put(`${side}LowerLeg`, [X, (78 + 20 * Math.sin(t * 3 + (side === rightArm ? 0 : Math.PI))) * DEG])
      }
      put('Spine', [X, -3 * DEG])
      put('Head', [Z, s(rightArm) * -6 * DEG])
      put(`${rightArm}UpperArm`, [Z, s(rightArm) * (138 * DEG + 7 * DEG * Math.sin(t * 5))])
      put(`${rightArm}LowerArm`, [Z, s(rightArm) * 30 * DEG * Math.sin(t * 9)])
    },
  }
  const poseNames = Object.keys(builders) as Exclude<Pose, 'idle'>[]
  const poseW: Record<string, number> = {}
  const poseV: Record<string, number> = {}
  const poseOut: Record<string, Map<string, THREE.Quaternion>> = {}
  for (const n of poseNames) {
    poseW[n] = 0
    poseV[n] = 0
    poseOut[n] = new Map()
  }
  let target: Pose = 'idle'
  // section-role poses all own the head, so the pointer look-at stays off while one is active
  const roleW = () => poseNames.reduce((a, n) => (ROLE_POSES.has(n) ? a + poseW[n] : a), 0)
  const idleD = new Map<string, THREE.Quaternion>() // sway / look-at deltas, absent = identity
  const idleQ: Record<string, THREE.Quaternion> = {
    Hips: new THREE.Quaternion(),
    Spine: new THREE.Quaternion(),
    Neck: new THREE.Quaternion(),
    Head: new THREE.Quaternion(),
  }
  const rq = new THREE.Quaternion()
  const id = new THREE.Quaternion()
  const total = new THREE.Quaternion()
  const part = new THREE.Quaternion()

  // ---- blink
  let blinkMesh: THREE.Mesh | null = null
  let blinkIdx = -1
  root.traverse((o) => {
    const m = o as THREE.Mesh
    if (blinkMesh || !m.isMesh || o.userData.id !== 'base|Body' || !m.morphTargetDictionary) return
    const d = m.morphTargetDictionary
    const i = d['vrc.Blink'] ?? d['まばたき']
    if (i !== undefined) {
      blinkMesh = m
      blinkIdx = i
    }
  })
  let blinkT = -1 // <0: waiting
  let nextBlink = BLINK.min + Math.random() * (BLINK.max - BLINK.min)
  const blinkTotal = BLINK.close + BLINK.hold + BLINK.open

  let time = 0
  let yaw = 0
  let pitch = 0
  let yawV = 0
  let pitchV = 0
  const q1 = new THREE.Quaternion()
  const q2 = new THREE.Quaternion()

  function setBlink(v: number) {
    const m = blinkMesh as THREE.Mesh | null
    if (m?.morphTargetInfluences) m.morphTargetInfluences[blinkIdx] = v
  }

  // critically damped spring (Unity SmoothDamp style, closed form)
  function damp(cur: number, to: number, vel: number, dt: number, smooth = LOOK.smooth): [number, number] {
    const w = 2 / smooth
    const x = w * dt
    const e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x)
    const dx = cur - to
    const tmp = (vel + w * dx) * dt
    return [to + (dx + tmp) * e, (vel - w * tmp) * e]
  }

  // ---- mocap clip playback: fades in over the procedural pose, drives every humanoid bone.
  // A sequence chains clips: the last `fade` seconds of one overlap the start of the next (cross-blended), so one-shots join without a cut.
  let seq: ClipSeq | null = null
  let si = 0 // current clip index
  let st = 0 // time inside it
  let clipWt = 0
  let clipVel = 0
  const dur = (c: ClipData) => (c.frames - 1) / c.fps
  const clipBones = Object.keys(hum)
    .map((n) => ({ n, o: bone(n), rest: tposeW[n] ? new THREE.Quaternion().fromArray(tposeW[n]) : undefined }))
    .filter((e): e is { n: string; o: THREE.Object3D; rest: THREE.Quaternion } => !!e.o && !!e.rest)
    .map((e) => ({ ...e, depth: depthOf(e.o), local: e.o.quaternion.clone() }))
    .sort((a, b) => a.depth - b.depth)
  const gripBones = clipBones.filter((e) => /^(Left|Right)(Index|Middle|Ring|Little)(Proximal|Intermediate|Distal)$/.test(e.n))
  let wasGripping = false
  function depthOf(o: THREE.Object3D) {
    let d = 0
    for (let p = o.parent; p; p = p.parent) d++
    return d
  }
  const cq = new THREE.Quaternion()
  const cq2 = new THREE.Quaternion()
  const cp = new THREE.Vector3()
  const cp2 = new THREE.Vector3()
  /** World delta of `name` in clip `c` at time `t` (seconds) into `out`. */
  const sampleQ = (c: ClipData, name: string, t: number, out: THREE.Quaternion) => {
    const arr = c.q[name]
    if (!arr) return false
    const x = Math.min(c.frames - 1, Math.max(0, t * c.fps))
    const f0 = Math.floor(x)
    const f1 = Math.min(c.frames - 1, f0 + 1)
    out.set(arr[f0 * 4], arr[f0 * 4 + 1], arr[f0 * 4 + 2], arr[f0 * 4 + 3])
    if (x > f0) out.slerp(cq2.set(arr[f1 * 4], arr[f1 * 4 + 1], arr[f1 * 4 + 2], arr[f1 * 4 + 3]), x - f0)
    return true
  }
  const sampleH = (c: ClipData, t: number, out: THREE.Vector3) => {
    const h = c.hips
    if (!h) return false
    const x = Math.min(c.frames - 1, Math.max(0, t * c.fps))
    const f0 = Math.floor(x)
    const f1 = Math.min(c.frames - 1, f0 + 1)
    out.set(h[f0 * 3], h[f0 * 3 + 1], h[f0 * 3 + 2]).lerp(cp2.set(h[f1 * 3], h[f1 * 3 + 1], h[f1 * 3 + 2]), x - f0)
    return true
  }
  // How different the end of `a` is from the start of `b` (worst body bone, degrees): the bigger the jump, the longer the blend.
  const seams = new WeakMap<ClipData, Map<ClipData, number>>()
  const seamDeg = (a: ClipData, b: ClipData) => {
    let m = seams.get(a)
    if (!m) seams.set(a, (m = new Map()))
    let v = m.get(b)
    if (v === undefined) {
      v = 0
      for (const n of Object.keys(a.q)) {
        const x = a.q[n]
        const y = b.q[n]
        if (!y || /Thumb|Index|Middle|Ring|Little/.test(n)) continue
        const i = (a.frames - 1) * 4
        const dot = Math.abs(x[i] * y[0] + x[i + 1] * y[1] + x[i + 2] * y[2] + x[i + 3] * y[3])
        v = Math.max(v, (2 * Math.acos(Math.min(1, dot)) * 180) / Math.PI)
      }
      m.set(b, v)
    }
    return v
  }
  /** Blend length (s): at least `base`, up to ~0.5 s longer for a 90° jump, never more than half of either clip. 0 = hard cut. */
  const fadeFor = (a: ClipData, b: ClipData, base: number) => (base <= 0 ? 0 : Math.min(Math.min(1.5, base + (seamDeg(a, b) / 90) * 0.5), dur(a) * 0.5, dur(b) * 0.5))
  const qB = new THREE.Quaternion()
  const pB = new THREE.Vector3()
  const applyClip = (dt: number) => {
    ;[clipWt, clipVel] = damp(clipWt, seq ? 1 : 0, clipVel, dt, 0.35)
    if (!seq) {
      if (clipWt < 1e-3 && clipWt !== 0) {
        clipWt = clipVel = 0
        for (const e of clipBones) if (!bases.has(e.n)) e.o.quaternion.copy(e.local) // fingers etc. go back to rest
      }
      if (clipWt === 0) return
    }
    const w = THREE.MathUtils.clamp(clipWt, 0, 1)
    let A: ClipData | null = null
    let B: ClipData | null = null
    let tA = 0
    let tB = 0
    let b = 0
    if (seq) {
      st += dt
      const n = seq.clips.length
      for (let guard = 0; guard < 8; guard++) {
        const d = dur(seq.clips[si])
        const nextI = si + 1 < n ? si + 1 : seq.loop ? 0 : -1
        const f = nextI < 0 ? 0 : fadeFor(seq.clips[si], seq.clips[nextI], seq.fade)
        if (st < d - f || (nextI < 0 && st < d)) break
        if (nextI < 0) {
          // sequence finished: hand the body back to the procedural poses
          const end = seq.onEnd
          seq = null
          end?.()
          break
        }
        if (f === 0 || st >= d) {
          st -= d - f // the next clip started `f` seconds before this one ended
          si = nextI
          if (f === 0) st = Math.max(0, st)
        } else break
      }
      if (seq) {
        const d = dur(seq.clips[si])
        const nextI = si + 1 < n ? si + 1 : seq.loop ? 0 : -1
        A = seq.clips[si]
        tA = Math.min(st, d)
        if (nextI >= 0) {
          const f = fadeFor(A, seq.clips[nextI], seq.fade)
          if (f > 0 && st > d - f) {
            B = seq.clips[nextI]
            tB = st - (d - f)
            b = THREE.MathUtils.smoothstep((st - (d - f)) / f, 0, 1)
          }
        }
      }
    }
    const cur = A ?? lastA
    if (!cur) return
    lastA = cur
    const xh = xf?.h ?? null
    let xk = 1 // 0..1 progress of the hand-over from the previous clip's last pose (1 = done)
    if (xf) {
      xf.t += dt
      xk = THREE.MathUtils.smoothstep(xf.t / XFADE, 0, 1)
      if (xf.t >= XFADE) xf = null
    }
    for (const e of clipBones) {
      if (!sampleQ(cur, e.n, A ? tA : lastT, cq)) continue
      if (B && sampleQ(B, e.n, tB, qB)) cq.slerp(qB, b)
      cq.multiply(e.rest)
      e.o.parent?.updateWorldMatrix(true, false)
      if (e.o.parent) e.o.parent.getWorldQuaternion(cq2)
      else cq2.identity()
      cq.premultiply(cq2.invert())
      const from = xf?.q.get(e.n)
      if (from) cq.copy(from).slerp(cq, xk)
      e.o.quaternion.slerp(cq, w)
      e.o.updateMatrix()
    }
    if (A) lastT = tA
    if (hips && hipsRestLocal0 && hipsRestWorld0) {
      if (sampleH(cur, A ? tA : lastT, cp)) {
        if (B && sampleH(B, tB, pB)) cp.lerp(pB, b)
        cp.sub(hipsRestWorld0)
        hips.parent?.updateWorldMatrix(true, false)
        if (hips.parent) hips.parent.getWorldQuaternion(cq2)
        else cq2.identity()
        cp.applyQuaternion(cq2.invert())
        hips.position.copy(hipsRestLocal0).addScaledVector(cp, w)
        if (xh) hips.position.copy(xh).lerp(hips.position, xk)
      }
    }
  }
  let lastA: ClipData | null = null
  let lastT = 0
  const XFADE = 0.35
  let xf: { t: number; q: Map<string, THREE.Quaternion>; h: THREE.Vector3 | null } | null = null

  let headTo = 0
  let headW = 0
  let headWV = 0
  const hf = new THREE.Vector3()
  const hq = new THREE.Quaternion()
  const hqr = new THREE.Quaternion()
  return {
    play(s) {
      if (s !== seq) {
        // one clip replacing another (e.g. the sign's Sit -> the glass act's Idle): without this the body snaps to the new clip's first frame in a single frame.
        // Remember how every bone stands right now and ease from it into the new clip.
        if (s && seq && clipWt > 0.3) {
          xf = { t: 0, q: new Map(clipBones.map((e) => [e.n, e.o.quaternion.clone()])), h: hips ? hips.position.clone() : null }
        } else xf = null
        si = 0
        st = 0
      }
      if (s) lastA = null
      seq = s
    },
    setPose(p) {
      if (p !== target) poseT = time
      target = p
    },
    update(dt, pointer, headYaw = 0) {
      dt = Math.min(dt, 0.1)
      time += dt

      // blink (kept in reduced mode)
      if (blinkT < 0) {
        nextBlink -= dt
        if (nextBlink <= 0) blinkT = 0
      } else {
        blinkT += dt
        let v: number
        if (blinkT < BLINK.close) v = blinkT / BLINK.close
        else if (blinkT < BLINK.close + BLINK.hold) v = 1
        else v = 1 - (blinkT - BLINK.close - BLINK.hold) / BLINK.open
        setBlink(Math.max(0, Math.min(1, v)))
        if (blinkT >= blinkTotal) {
          setBlink(0)
          blinkT = -1
          nextBlink = BLINK.min + Math.random() * (BLINK.max - BLINK.min)
        }
      }

      idleD.clear()
      if (!opts.reduced) {
        // breathing
        if (chest && chestScale) {
          chest.scale.set(chestScale.x, chestScale.y * (1 + BREATH.amp * (1 - THREE.MathUtils.clamp(clipWt, 0, 1)) * Math.sin((time / BREATH.period) * Math.PI * 2)), chestScale.z)
        }

        // sway: hips roll about world Z, spine counter-rotates
        const sw = SWAY.amp * Math.sin((time / SWAY.period) * Math.PI * 2)
        idleD.set('Hips', idleQ.Hips.setFromAxisAngle(Z, sw))
        idleD.set('Spine', idleQ.Spine.setFromAxisAngle(Z, -sw))

        // look-at (off in flail, stareTry and boopBack)
        const lookScale = 1 - Math.min(1, poseW.flail + poseW.stareTry + poseW.boopBack + poseW.sitLogo + roleW())
        const ty = pointer ? THREE.MathUtils.clamp(pointer.x * LOOK.yaw, -LOOK.yaw, LOOK.yaw) * lookScale : 0
        const tp = pointer ? THREE.MathUtils.clamp(pointer.y * LOOK.pitch, -LOOK.pitch, LOOK.pitch) * lookScale : 0
        ;[yaw, yawV] = damp(yaw, ty, yawV, dt)
        ;[pitch, pitchV] = damp(pitch, tp, pitchV, dt)
        // pointer.x>0 = screen right = world +X: yaw about +Y; pointer.y>0 = up: pitch about -X
        const look = (out: THREE.Quaternion, share: number) => {
          q1.setFromAxisAngle(Y, yaw * share)
          q2.setFromAxisAngle(X, -pitch * share)
          return out.copy(q1.multiply(q2))
        }
        idleD.set('Neck', look(idleQ.Neck, 1 - LOOK.headShare))
        idleD.set('Head', look(idleQ.Head, LOOK.headShare))
      }

      // poses: damp each weight toward its target, rebuild the active poses' deltas
      const blend = target === 'flail' || target === 'boopBack' ? FLAIL_BLEND : POSE_BLEND
      for (const n of poseNames) {
        ;[poseW[n], poseV[n]] = damp(poseW[n], n === target ? 1 : 0, poseV[n], dt, blend)
        if (n !== target && Math.abs(poseW[n]) < 1e-3) poseW[n] = poseV[n] = 0
        if (poseW[n] === 0) continue
        const out = poseOut[n]
        out.clear()
        builders[n](
          time,
          (name, ...rots) => {
            let q = out.get(name)
            if (!q) out.set(name, (q = new THREE.Quaternion()))
            q.identity()
            for (const [axis, ang] of rots) q.premultiply(rq.setFromAxisAngle(axis, ang))
          },
          sideFn,
        )
      }

      for (const [name, b] of bones) {
        const base = bases.get(name)!
        total.identity()
        for (const n of poseNames) {
          const w = poseW[n]
          const q = w === 0 ? undefined : poseOut[n].get(name)
          if (q) total.premultiply(part.copy(id).slerp(q, THREE.MathUtils.clamp(w, 0, 1)))
        }
        const iq = idleD.get(name)
        if (iq) total.multiply(iq)
        setWorldDelta(b, base, total)
      }
      // Curl the raised fingers around the handle, then restore them as the hanging pose fades.
      const grip = THREE.MathUtils.clamp(poseW.hangNav, 0, 1)
      if (grip > 0 || wasGripping) {
        for (const e of gripBones) {
          const angle = e.n.endsWith('Distal') ? 35 : 60
          setWorldDelta(e.o, e.local, rq.setFromAxisAngle(X, angle * DEG * grip))
        }
        wasGripping = grip > 0
      }
      applyClip(dt)
      // on top of the clip: headYaw is where her face points (model space), whatever the clip does with her neck
      if (headYaw) headTo = headYaw
      ;[headW, headWV] = damp(headW, headYaw ? 1 : 0, headWV, dt)
      const head = headW > 1e-3 ? bones.get('Head') : undefined
      const rest = head && clipBones.find((e) => e.n === 'Head')?.rest
      if (head && rest) {
        head.updateWorldMatrix(true, false)
        hf.set(0, 0, 1).applyQuaternion(head.getWorldQuaternion(hq).multiply(hqr.copy(rest).invert()))
        const off = headTo - Math.atan2(hf.x, hf.z)
        const turn = Math.atan2(Math.sin(off), Math.cos(off)) * headW
        const neck = bones.get('Neck')
        if (neck) { swing(neck, Y, turn * 0.4); neck.updateMatrix() }
        swing(head, Y, turn * (neck ? 0.6 : 1))
        head.updateMatrix()
      }
    },
  }
}

const _w = new THREE.Quaternion()
function swing(bone: THREE.Object3D, axis: THREE.Vector3, angle: number) {
  bone.parent?.updateWorldMatrix(true, false)
  if (bone.parent) bone.parent.getWorldQuaternion(_pq)
  else _pq.identity()
  _w.setFromAxisAngle(axis, angle)
  _dq.copy(_pq).invert().multiply(_w).multiply(_pq)
  bone.quaternion.premultiply(_dq)
}
