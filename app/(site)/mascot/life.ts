import * as THREE from 'three'

// Procedural "life" for the Airi mascot: arms-down rest pose, breathing, sway, blink, head/neck look-at.
// Bones are resolved through the Unity-humanoid map in scene.userData.humanoid (the rig's own bone names differ).
// All motion is applied as WORLD-space deltas on top of each bone's rest quaternion, so it does not depend on
// the bone's local axes (unknown for this export).

export type Life = { update(dt: number, pointer: { x: number; y: number } | null): void }

const DEG = Math.PI / 180
const X = new THREE.Vector3(1, 0, 0)
const Y = new THREE.Vector3(0, 1, 0)
const Z = new THREE.Vector3(0, 0, 1)

const ARM_DROP = 70 * DEG
const ELBOW_BEND = 10 * DEG
const BREATH = { amp: 0.012, period: 4 }
const SWAY = { amp: 1.5 * DEG, period: 7 }
const LOOK = { yaw: 35 * DEG, pitch: 20 * DEG, headShare: 0.6, smooth: 0.25 }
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
  const spine = bone('Spine')
  const chest = bone('Chest')
  const neck = bone('Neck')
  const head = bone('Head')
  const rest = (b: THREE.Object3D | null) => b?.quaternion.clone()
  const hipsQ = rest(hips)
  const spineQ = rest(spine)
  const neckQ = rest(neck)
  const headQ = rest(head)
  const chestScale = chest?.scale.clone()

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
  function damp(cur: number, target: number, vel: number, dt: number): [number, number] {
    const w = 2 / LOOK.smooth
    const x = w * dt
    const e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x)
    const dx = cur - target
    const tmp = (vel + w * dx) * dt
    return [target + (dx + tmp) * e, (vel - w * tmp) * e]
  }

  return {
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

      if (opts.reduced) return

      // breathing
      if (chest && chestScale) {
        chest.scale.set(chestScale.x, chestScale.y * (1 + BREATH.amp * Math.sin((time / BREATH.period) * Math.PI * 2)), chestScale.z)
      }

      // sway: hips roll about world Z, spine counter-rotates
      const sw = SWAY.amp * Math.sin((time / SWAY.period) * Math.PI * 2)
      if (hips && hipsQ) setWorldDelta(hips, hipsQ, q1.setFromAxisAngle(Z, sw))
      if (spine && spineQ) setWorldDelta(spine, spineQ, q1.setFromAxisAngle(Z, -sw))

      // look-at
      const ty = pointer ? THREE.MathUtils.clamp(pointer.x * LOOK.yaw, -LOOK.yaw, LOOK.yaw) : 0
      const tp = pointer ? THREE.MathUtils.clamp(pointer.y * LOOK.pitch, -LOOK.pitch, LOOK.pitch) : 0
      ;[yaw, yawV] = damp(yaw, ty, yawV, dt)
      ;[pitch, pitchV] = damp(pitch, tp, pitchV, dt)
      const apply = (b: THREE.Object3D | null, base: THREE.Quaternion | undefined, share: number) => {
        if (!b || !base) return
        // pointer.x>0 = screen right = world +X: yaw about +Y; pointer.y>0 = up: pitch about -X
        q1.setFromAxisAngle(Y, yaw * share)
        q2.setFromAxisAngle(X, -pitch * share)
        q1.multiply(q2)
        setWorldDelta(b, base, q1)
      }
      apply(neck, neckQ, 1 - LOOK.headShare)
      apply(head, headQ, LOOK.headShare)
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
