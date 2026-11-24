import * as THREE from 'three'
import type { Pose } from './director'

// Procedural "life" for the Airi mascot: arms-down rest pose, breathing, sway, blink, head/neck look-at,
// and named intro poses (holdSign, leanIn, tapGlass, flail, stareTry, boopBack).
// Bones are resolved through the Unity-humanoid map in scene.userData.humanoid (the rig's own bone names differ).
// All motion is applied as WORLD-space deltas on top of each bone's rest quaternion, so it does not depend on
// the bone's local axes (unknown for this export).

export type Life = { update(dt: number, pointer: { x: number; y: number } | null): void; setPose(p: Pose): void }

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
const POSE_BONES = ['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'LeftUpperArm', 'RightUpperArm', 'LeftLowerArm', 'RightLowerArm', 'LeftUpperLeg', 'RightUpperLeg', 'LeftLowerLeg', 'RightLowerLeg', 'LeftHand', 'RightHand']

export function createLife(root: THREE.Object3D, opts: { reduced: boolean }): Life {
  root.updateMatrixWorld(true)
  const bone = (n: string) => resolve(root, n)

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

  return {
    setPose(p) {
      target = p
    },
    update(dt, pointer) {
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
          chest.scale.set(chestScale.x, chestScale.y * (1 + BREATH.amp * Math.sin((time / BREATH.period) * Math.PI * 2)), chestScale.z)
        }

        // sway: hips roll about world Z, spine counter-rotates
        const sw = SWAY.amp * Math.sin((time / SWAY.period) * Math.PI * 2)
        idleD.set('Hips', idleQ.Hips.setFromAxisAngle(Z, sw))
        idleD.set('Spine', idleQ.Spine.setFromAxisAngle(Z, -sw))

        // look-at (off in flail, stareTry and boopBack)
        const lookScale = 1 - Math.min(1, poseW.flail + poseW.stareTry + poseW.boopBack + poseW.sitLogo)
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
