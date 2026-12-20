import * as THREE from 'three'

/**
 * VRChat constraints (Rotation / Parent / Position) of the outfit, exported by tools/unity/PhysBoneExport.cs as `constraints` in physbones.json.
 * The glTF export strips them, so the bones they drive (sailor sleeves and collar, skirt roots, ribbons...) stayed at rest while the body moved:
 * the clothes looked detached from the body. Each frame, after the animation and before the spring bones, the driven bone is moved from how far
 * its sources have moved since the rest pose. Not emulated: per-axis masks, offsets, FreezeToWorld (the rest pose already contains the offsets).
 */
export type PbConstraint = {
  type: 'rotation' | 'parent' | 'position'
  target: string
  targetPath?: string
  weight: number
  sources: { name: string; path?: string; weight: number }[]
}

export type Constraints = { update(): void; count: number }

const _q = new THREE.Quaternion()
const _q2 = new THREE.Quaternion()
const _qi = new THREE.Quaternion()
const _v = new THREE.Vector3()
const _v2 = new THREE.Vector3()
const _s = new THREE.Vector3()
const _m = new THREE.Matrix4()
const _pm = new THREE.Matrix4()

type Src = { node: THREE.Object3D; w: number; q0: THREE.Quaternion; p0: THREE.Vector3; m0inv: THREE.Matrix4 }
type Item = { c: PbConstraint; node: THREE.Object3D; depth: number; srcs: Src[]; q0: THREE.Quaternion; p0: THREE.Vector3; m0: THREE.Matrix4; w: number }

const depthOf = (o: THREE.Object3D) => {
  let d = 0
  for (let p = o.parent; p; p = p.parent) d++
  return d
}
const isUnder = (o: THREE.Object3D, anc: THREE.Object3D) => {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p === anc) return true
  return false
}

/** `find` resolves a bone by name / avatar path (hair.ts' own lookup). Rest = the pose the model has right now (call it before any clip plays). */
export function createConstraints(root: THREE.Object3D, list: PbConstraint[], find: (name: string, path?: string) => THREE.Object3D | null): Constraints {
  root.updateMatrixWorld(true)
  const items: Item[] = []
  for (const c of list) {
    if (c.type === 'position') continue // checked on Sakura's sailor outfit: they pull the collar and ribbon off the chest (sources are physbone-driven), without them it sits right
    const node = find(c.target, c.targetPath)
    if (!node || !c.sources?.length) continue
    const srcs: Src[] = []
    for (const s of c.sources) {
      const sn = find(s.name, s.path)
      if (!sn || sn === node || isUnder(sn, node)) continue // a source below its own target would chase itself
      const m = sn.matrixWorld
      srcs.push({ node: sn, w: s.weight, q0: sn.getWorldQuaternion(new THREE.Quaternion()), p0: sn.getWorldPosition(new THREE.Vector3()), m0inv: m.clone().invert() })
    }
    if (!srcs.length) continue
    items.push({ c, node, depth: depthOf(node), srcs, q0: node.getWorldQuaternion(new THREE.Quaternion()), p0: node.getWorldPosition(new THREE.Vector3()), m0: node.matrixWorld.clone(), w: THREE.MathUtils.clamp(c.weight, 0, 1) })
  }
  items.sort((a, b) => a.depth - b.depth) // parents first: a constrained bone may be the source of the next one

  const apply = (it: Item) => {
    const n = it.node
    const tw = it.srcs.reduce((a, s) => a + s.w, 0)
    if (tw <= 0 || it.w <= 0) return
    const norm = tw > 1 ? 1 / tw : 1
    // where the constraint wants the bone (world)
    const wq = new THREE.Quaternion().copy(it.q0)
    const wp = _v2.copy(it.p0)
    if (it.c.type === 'rotation') {
      for (const s of it.srcs) {
        s.node.getWorldQuaternion(_q2)
        _q.copy(_q2).multiply(_qi.copy(s.q0).invert()) // the source's turn since rest, in world space
        wq.premultiply(_q2.identity().slerp(_q, s.w * norm))
      }
    } else if (it.c.type === 'position') {
      for (const s of it.srcs) wp.add(s.node.getWorldPosition(_v).sub(s.p0).multiplyScalar(s.w * norm))
    } else {
      // parent: the bone rides on its sources as if it were their child; what the weights leave over stays at rest
      wp.multiplyScalar(1 - tw * norm)
      for (const s of it.srcs) {
        _m.copy(s.node.matrixWorld).multiply(s.m0inv).multiply(it.m0) // the source's move since rest, applied to the bone's rest
        _m.decompose(_v, _q, _s)
        wp.addScaledVector(_v, s.w * norm)
        wq.slerp(_q, s.w * norm)
      }
    }
    // blend with where the animation left it, by the constraint's own weight
    const curQ = n.getWorldQuaternion(new THREE.Quaternion())
    const curP = n.getWorldPosition(new THREE.Vector3())
    const outQ = curQ.slerp(wq, it.w)
    const outP = curP.lerp(wp, it.w)
    const parent = n.parent
    if (!parent) return
    _pm.copy(parent.matrixWorld).invert()
    _m.compose(outP, outQ, _s.set(1, 1, 1))
    _m.premultiply(_pm).decompose(_v, _q, _s)
    if (it.c.type !== 'position') n.quaternion.copy(_q)
    if (it.c.type !== 'rotation') n.position.copy(_v)
    n.updateMatrixWorld(true)
  }

  return {
    count: items.length,
    update() {
      if (!items.length) return
      root.updateMatrixWorld(true)
      for (const it of items) apply(it)
    },
  }
}
