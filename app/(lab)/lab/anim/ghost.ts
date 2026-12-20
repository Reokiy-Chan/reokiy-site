import type * as T from 'three'

// Comparador A/B del estudio: segundo avatar («fantasma») clonado del principal.
// La geometria, las texturas y los materiales lil-toon se COMPARTEN con el original (SkeletonUtils.clone no los duplica);
// solo el esqueleto (y su textura de huesos) es propio, y es lo unico que hay que liberar al apagarlo.

export type Cmp = {
  mode: 'off' | 'ghost' | 'side' | 'curtain'
  what: 'orig' | 'fixes' | 'other'
  other: string // url del clip B cuando what = 'other'
  otherStage: 'ready' | 'baked'
  /** sec: mismo segundo (B repite al acabar) · frame: mismo fotograma (B se queda en el ultimo) · short: bucle comun del mas corto · indep: B va por su cuenta */
  sync: 'sec' | 'frame' | 'short' | 'indep'
}
export const DEFAULT_CMP: Cmp = { mode: 'off', what: 'orig', other: '', otherStage: 'ready', sync: 'sec' }
export const SIDE_X = 0.9
export const GHOST_TINT = 0xff9b5a

export type Ghost = {
  root: T.Object3D
  /** Hueso del clon que corresponde a cada pair del avatar principal (mismo indice). */
  nodes: T.Object3D[]
  /** 'ghost': material propio semitransparente teñido · 'real': los materiales originales (compartidos). */
  setLook: (look: 'ghost' | 'real') => void
  dispose: () => void
}

export function createGhost(THREE: typeof T, clone: (o: T.Object3D) => T.Object3D, source: T.Object3D, pairNodes: T.Object3D[], parent: T.Object3D): Ghost {
  const root = clone(source)
  const srcAll: T.Object3D[] = []
  const dstAll: T.Object3D[] = []
  source.traverse((o) => srcAll.push(o))
  root.traverse((o) => dstAll.push(o))
  const idx = new Map(srcAll.map((o, i) => [o, i]))
  const nodes = pairNodes.map((n) => dstAll[idx.get(n) ?? -1])
  const meshes: { m: T.Mesh; mat: T.Material | T.Material[]; cast: boolean }[] = []
  root.traverse((o) => {
    const m = o as T.Mesh
    if (m.isMesh) meshes.push({ m, mat: m.material, cast: m.castShadow })
  })
  const ghostMat = new THREE.MeshStandardMaterial({
    color: GHOST_TINT,
    emissive: GHOST_TINT,
    emissiveIntensity: 0.25,
    roughness: 0.85,
    metalness: 0,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  })
  let look: 'ghost' | 'real' | '' = ''
  parent.add(root)
  return {
    root,
    nodes,
    setLook: (l) => {
      if (l === look) return
      look = l
      for (const e of meshes) {
        e.m.material = l === 'ghost' ? ghostMat : e.mat
        e.m.castShadow = l === 'ghost' ? false : e.cast
      }
    },
    dispose: () => {
      root.removeFromParent()
      root.traverse((o) => {
        const sk = (o as T.SkinnedMesh).skeleton
        if (sk) sk.dispose() // textura de huesos propia del clon; la geometria y los materiales son del original
      })
      ghostMat.dispose()
      meshes.length = 0
      nodes.length = 0
    },
  }
}
