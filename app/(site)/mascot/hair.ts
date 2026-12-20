import * as THREE from 'three'
import { createConstraints } from './constraints'
import {
  VRMSpringBoneManager,
  VRMSpringBoneJoint,
  VRMSpringBoneCollider,
  VRMSpringBoneColliderShapeSphere,
  VRMSpringBoneColliderShapeCapsule,
  VRMSpringBoneColliderShapePlane,
  VRMSpringBoneColliderHelper,
  VRMSpringBoneJointHelper,
  type VRMSpringBoneColliderGroup,
} from '@pixiv/three-vrm-springbone'
import {
  FALLBACK_COLLIDERS,
  FALLBACK_PRESETS,
  FALLBACK_RULES,
  HAIR_TUNE_DEFAULT,
  LITE_COLLIDERS,
  TUNE_RANGE,
  capsuleEnds,
  dragForStep,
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
 * Hair, ears and ribbons as spring bones (see physmap.ts for the PhysBone translation). Simulated in world space: the stage's
 * root never moves (travel moves the canvas, framing moves the camera). Order per frame: life.update -> hair.update -> render.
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
  detachHelpers(): () => void
  setDebug(on: boolean): void
  stats(): HairStats
  dispose(): void
}

type Groups = { full: VRMSpringBoneColliderGroup; lite: VRMSpringBoneColliderGroup }
type FbSaved = { bone: string; shape: 'sphere' | 'capsule'; a: number[]; b?: number[]; r: number }

const nameOf = (o: THREE.Object3D): string => (o.userData?.name as string | undefined) ?? o.name
const isHelper = (o: THREE.Object3D) => o.name.startsWith('__hair:')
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
    if (o === top || isHelper(o)) return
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
        const k: THREE.Object3D | undefined = cur?.children.find((c) => !isHelper(c) && (nameOf(c) === seg || stem(nameOf(c)) === stem(seg)))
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
      if (isHelper(o)) return
      const n = nameOf(o)
      const rule = FALLBACK_RULES.find((r) => r.re.test(n))
      if (rule) {
        const set = new Set<THREE.Object3D>()
        o.traverse((c) => !isHelper(c) && set.add(c))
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

  // ---- 3. colliders ----
  const colById = new Map<string, VRMSpringBoneCollider>()
  const colBone = new Map<string, THREE.Object3D>()
  const addCollider = (id: string, bone: THREE.Object3D, col: VRMSpringBoneCollider) => {
    col.name = `__hair:col:${id}`
    bone.add(col)
    colById.set(id, col)
    colBone.set(id, bone)
  }
  const v3 = (a: ArrayLike<number>) => new THREE.Vector3(a[0], a[1], a[2])
  if (source === 'physbones.json' && json) {
    const used = new Set<string>()
    for (const c of chains) if (c.ch.allowCollision !== false) c.ch.colliders.forEach((id) => used.add(id))
    for (const id of used) {
      const pc: PbCollider | undefined = json.colliders.find((c) => c.id === id)
      const bone = pc ? findBone(pc.bone, pc.bonePath) : null
      if (!pc || !bone) continue
      const r = pc.radius * maxScale(bone)
      let shape
      if (pc.shape === 'sphere') shape = new VRMSpringBoneColliderShapeSphere({ offset: v3(u2g(pc.position)), radius: r, inside: !!pc.insideBounds })
      else if (pc.shape === 'capsule') {
        const e = capsuleEnds(pc)
        shape = new VRMSpringBoneColliderShapeCapsule({ offset: v3(e.a), tail: v3(e.b), radius: r, inside: !!pc.insideBounds })
      } else if (pc.shape === 'plane') shape = new VRMSpringBoneColliderShapePlane({ offset: v3(u2g(pc.position)), normal: v3(planeNormal(pc)) })
      else {
        console.warn(`[mascot] physbones.json: unknown collider shape "${pc.shape}" (${id}), skipped`)
        continue
      }
      addCollider(id, bone, new VRMSpringBoneCollider(shape))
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
      if (!bone) continue
      const shape = s.shape === 'sphere' ? new VRMSpringBoneColliderShapeSphere({ offset: v3(s.a), radius: s.r }) : new VRMSpringBoneColliderShapeCapsule({ offset: v3(s.a), tail: v3(s.b ?? s.a), radius: s.r })
      addCollider(f.id, bone, new VRMSpringBoneCollider(shape))
    }
    if (!saved) root.userData.hairCol = toSave
  }
  const headBone = humBone('Head')
  const liteHost = new Set<THREE.Object3D>([headBone, humBone('Neck')].filter(Boolean) as THREE.Object3D[])
  const isLite = (id: string) => (source === 'fallback' ? LITE_COLLIDERS.includes(id) : liteHost.has(colBone.get(id) as THREE.Object3D))

  // ---- 4. joints ----
  const manager = new VRMSpringBoneManager()
  const joints: VRMSpringBoneJoint[] = []
  const base: JointBase[] = []
  const restQ: THREE.Quaternion[] = []
  const groups: Groups[] = []
  const bones = new Set<THREE.Object3D>()
  const tips: THREE.Object3D[] = []
  for (const c of chains) {
    const ids = c.ch.allowCollision === false ? [] : c.ch.colliders.filter((id) => colById.has(id))
    const g: Groups = { full: { colliders: ids.map((id) => colById.get(id) as VRMSpringBoneCollider) }, lite: { colliders: ids.filter(isLite).map((id) => colById.get(id) as VRMSpringBoneCollider) } }
    const eligible = (o: THREE.Object3D) => o.children.filter((k) => c.set.has(k) && !isHelper(k))
    const depth = new Map<THREE.Object3D, number>()
    let maxD = 1
    const measure = (o: THREE.Object3D, d: number) => {
      depth.set(o, d)
      maxD = Math.max(maxD, d)
      eligible(o).forEach((k) => measure(k, d + 1))
    }
    measure(c.node, 0)
    const scale = maxScale(c.node)
    const mc = source === 'fallback' ? 'Ignore' : c.ch.multiChild ?? 'Ignore'
    const tip = (parent: THREE.Object3D, p: THREE.Vector3) => {
      const t = new THREE.Object3D()
      t.name = '__hair:tip'
      t.position.copy(p)
      parent.add(t)
      tips.push(t)
      return t
    }
    const walk = (o: THREE.Object3D) => {
      const kids = eligible(o)
      bones.add(o)
      if (o !== c.node) {
        let tail: THREE.Object3D | null = null
        if (kids.length === 1) tail = kids[0]
        else if (kids.length > 1) {
          if (mc === 'First') tail = kids[0]
          else if (mc === 'Average') tail = tip(o, kids.reduce((s, k) => s.add(k.position), new THREE.Vector3()).divideScalar(kids.length))
        } else if (source === 'physbones.json') {
          if (c.ch.endpoint) tail = tip(o, v3(u2g(c.ch.endpoint)))
        } else if (!nameOf(o).endsWith('_end')) {
          tail = tip(o, o.position.clone().applyQuaternion(o.quaternion.clone().invert()).multiplyScalar(0.7))
        }
        if (tail) {
          const j = new VRMSpringBoneJoint(o, tail, {}, [g.full])
          o.matrixAutoUpdate = true // the library switches it off; with it on a bone stays coherent when the physics is off
          joints.push(j)
          base.push(jointBase(c.ch, (depth.get(o) ?? 0) / maxD, scale))
          restQ.push(o.quaternion.clone())
          groups.push(g)
        }
      }
      kids.forEach(walk)
    }
    walk(c.node)
  }
  root.updateMatrixWorld(true)
  joints.forEach((j) => manager.addJoint(j))
  manager.setInitState()
  const maxAngle = base.map((b) => b.maxAngle)

  // ---- state ----
  let qOn = true // quality gate (setEnabled)
  let eff = true // qOn && tune.on, as last applied
  let detail: 'full' | 'lite' = 'full'
  let groupsDetail: 'full' | 'lite' = 'full'
  const tune: HairTune = { ...HAIR_TUNE_DEFAULT }
  let time = 0
  let acc = 0
  let resets = 0
  let steps = 0
  const ext = new THREE.Vector3()
  const extTarget = new THREE.Vector3()
  const wind = new THREE.Vector3()
  const headQ = new THREE.Quaternion()
  const prevHeadQ = new THREE.Quaternion()
  let hasHead = false
  const _q = new THREE.Quaternion()
  const _force = new THREE.Vector3()

  const reset = () => {
    root.updateMatrixWorld(true)
    manager.reset()
    root.updateMatrixWorld(true) // the second pass sees coherent world matrices for the non-joint bones in between
    manager.reset()
    ext.set(0, 0, 0)
    hasHead = false
    acc = 0
    resets++
  }
  const sync = () => {
    const now = qOn && tune.on
    if (now !== eff) {
      eff = now
      reset()
    }
  }
  const useGroups = (d: 'full' | 'lite') => {
    if (d === groupsDetail) return
    groupsDetail = d
    for (let i = 0; i < joints.length; i++) joints[i].colliderGroups = [d === 'lite' ? groups[i].lite : groups[i].full]
  }

  const update = (dt: number) => {
    if (!eff || !(dt > 0)) return
    if (dt > 0.25) {
      reset() // woke up from a hidden tab or a parked stage: never simulate the gap
      return
    }
    if (headBone) {
      headBone.getWorldQuaternion(headQ)
      if (hasHead && 2 * Math.acos(Math.min(1, Math.abs(headQ.dot(prevHeadQ)))) > (40 * Math.PI) / 180) {
        reset() // hard cut of a clip, held pose, scrubbing
        return
      }
      prevHeadQ.copy(headQ)
      hasHead = true
    }
    time += dt
    wind.set(0.55 * Math.sin(0.9 * time) + 0.25 * Math.sin(2.3 * time + 1.7), 0.08 * Math.sin(1.7 * time), 0.35 + 0.25 * Math.sin(1.3 * time + 0.4)).multiplyScalar(tune.wind)
    ext.addScaledVector(_force.copy(extTarget).sub(ext), 1 - Math.exp(-dt / 0.12))
    let n: number
    let h: number
    if (detail === 'full') {
      n = clamp(Math.ceil(dt / (1 / 30)), 1, 3)
      h = dt / n
    } else {
      acc = Math.min(acc + dt, 2 / 30 + 1 / 30)
      n = Math.min(2, Math.floor(acc * 30))
      acc -= n / 30
      h = 1 / 30
      if (n === 0) return
    }
    useGroups(detail)
    const wx = wind.x + ext.x
    const wy = wind.y + ext.y
    const wz = wind.z + ext.z
    for (let i = 0; i < joints.length; i++) {
      const b = base[i]
      const s = joints[i].settings
      s.stiffness = b.stiffness * tune.stiffness
      s.dragForce = dragForStep(clamp(b.drag * tune.drag, 0, 0.95), h)
      s.hitRadius = b.hitRadius * tune.radius
      const k = 1 - b.immobile
      const gx = wx * k
      const gy = -b.gravitySign * b.gravityPower * tune.gravity + wy * k
      const gz = wz * k
      const len = Math.sqrt(gx * gx + gy * gy + gz * gz)
      if (len < 1e-6) {
        s.gravityPower = 0
        s.gravityDir.set(0, -1, 0)
      } else {
        s.gravityPower = len
        s.gravityDir.set(gx / len, gy / len, gz / len)
      }
    }
    for (let k = 0; k < n; k++) manager.update(h)
    for (let i = 0; i < joints.length; i++) {
      const m = maxAngle[i]
      if (m <= 0) continue
      const bone = joints[i].bone
      const ang = 2 * Math.acos(Math.min(1, Math.abs(bone.quaternion.dot(restQ[i]))))
      if (ang > m) {
        _q.copy(bone.quaternion)
        bone.quaternion.copy(restQ[i]).slerp(_q, m / ang)
        bone.updateMatrix()
      }
    }
    steps += n
  }

  // ---- helpers (dev only) ----
  let debug: THREE.Object3D[] = []
  const setDebug = (on: boolean) => {
    if (process.env.NODE_ENV === 'production' || !opts.scene) return
    for (const d of debug) {
      opts.scene.remove(d)
      ;(d as unknown as { dispose?: () => void }).dispose?.()
    }
    debug = []
    if (!on) return
    for (const c of colById.values()) debug.push(new VRMSpringBoneColliderHelper(c))
    for (const j of joints) debug.push(new VRMSpringBoneJointHelper(j))
    debug.forEach((d) => opts.scene?.add(d))
  }

  const detachHelpers = () => {
    const held: [THREE.Object3D, THREE.Object3D][] = []
    root.traverse((o) => {
      if (isHelper(o) && o.parent) held.push([o, o.parent])
    })
    held.forEach(([o]) => o.removeFromParent())
    return () => held.forEach(([o, p]) => p.add(o))
  }

  // the outfit's VRChat constraints (sleeves, collar, skirt roots follow the body): before the springs read the bones
  const cons = json?.constraints?.length ? createConstraints(root, json.constraints, findBone) : null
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
    detachHelpers,
    setDebug,
    stats: () => ({ enabled: eff, detail, source, chains: chains.length, joints: joints.length, colliders: colById.size, missing: [...missing], resets, steps }),
    dispose() {
      setDebug(false)
      reset()
      detachHelpers()
      bones.forEach((b) => (b.matrixAutoUpdate = true))
      joints.forEach((j) => (j.bone.matrixAutoUpdate = true))
      tips.length = 0
    },
  }
}
