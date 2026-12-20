import * as THREE from 'three'
import { FINGER, parentOf, legSeries, findLoop, qOf, AX, type Raw, type Rest, type Fix, type Keys } from './edit'

// Automatic scanner of a built clip (what buildEdited gives = what you see). Pure: returns incidents with an optional ready-made Fix each.
// Frames are OUTPUT frames. Detectors: pops, arms through the body, joint limits, head / gaze, feet & floor, loop seam, rhythm.

const DEG = Math.PI / 180
export type Cat = 'pies' | 'brazos' | 'cabeza' | 'tiempo'
export type Sev = 'alta' | 'media' | 'baja' | 'info'
export type Incident = {
  id: string
  kind: 'pop' | 'pierce' | 'limit' | 'head' | 'gaze' | 'slide' | 'sink' | 'float' | 'loop' | 'frozen' | 'accel'
  cat: Cat
  sev: Sev
  bones: string[]
  f0: number
  f1: number
  text: string
  value: number
  fix?: Fix
}
export type ScanResult = { issues: Incident[]; frames: number; badFrames: number; count: number; gaze: number | null }
export const CAT_ES: Record<Cat, string> = { pies: 'Pies y piernas', brazos: 'Brazos y manos', cabeza: 'Cabeza y mirada', tiempo: 'Tiempo y ritmo' }

const BONE_ES: Record<string, string> = { Hips: 'cadera', Spine: 'columna', Chest: 'pecho', UpperChest: 'pecho alto', Neck: 'cuello', Head: 'cabeza', Shoulder: 'hombro', UpperArm: 'brazo', LowerArm: 'antebrazo', Hand: 'mano', UpperLeg: 'muslo', LowerLeg: 'espinilla', Foot: 'pie', Toes: 'dedos del pie' }
export const boneEs = (n: string) => {
  const m = /^(Left|Right)(.+)$/.exec(n)
  return m ? `${BONE_ES[m[2]] ?? m[2]} ${m[1] === 'Left' ? 'izq.' : 'der.'}` : (BONE_ES[n] ?? n)
}
const BODY = (k: string) => !FINGER.test(k) && !/Eye|Jaw|Toes/.test(k)
const catOf = (b: string): Cat => (/Hips|Leg|Foot|Toes/.test(b) ? 'pies' : /Arm|Hand|Shoulder/.test(b) ? 'brazos' : /Head|Neck/.test(b) ? 'cabeza' : 'tiempo')
const median = (a: number[]) => {
  if (!a.length) return 0
  const s = [...a].sort((x, y) => x - y)
  return s[Math.floor(s.length / 2)]
}
const angle = (a: number[], i: number, j: number) => {
  const dot = Math.abs(a[i * 4] * a[j * 4] + a[i * 4 + 1] * a[j * 4 + 1] + a[i * 4 + 2] * a[j * 4 + 2] + a[i * 4 + 3] * a[j * 4 + 3])
  return (2 * Math.acos(Math.min(1, dot))) / DEG
}
const sevOf = (v: number, hi: number, mid: number): Sev => (v > hi ? 'alta' : v > mid ? 'media' : 'baja')
const names = (b: string[]) => (b.length > 3 ? `${boneEs(b[0])} y ${b.length - 1} más` : b.map(boneEs).join(', '))
const range = (f0: number, f1: number) => (f0 === f1 ? `fotograma ${f0}` : `fotogramas ${f0}–${f1}`)
/** Groups sorted frame numbers into runs (gap <= maxGap), keeps runs of at least minLen frames. */
function runs(flags: boolean[], minLen = 1, maxGap = 1): [number, number][] {
  const out: [number, number][] = []
  for (let f = 0; f < flags.length; f++) {
    if (!flags[f]) continue
    const last = out[out.length - 1]
    if (last && f - last[1] <= maxGap + 1) last[1] = f
    else out.push([f, f])
  }
  return out.filter(([a, b]) => b - a + 1 >= minLen)
}

// ---------------------------------------------------------------- forward kinematics (same convention as legSeries: a joint sits at parent + parentDelta * restOffset)
function fk(d: Raw, rest: Rest, want: string[]): Record<string, Float32Array> {
  const n = d.frames
  const has = (k: string) => !!d.q[k] && !!rest[k]
  const order: string[] = []
  const seen = new Set<string>()
  const add = (b: string) => {
    if (seen.has(b) || !has(b)) return
    const p = parentOf(b, has)
    if (p && has(p)) add(p)
    seen.add(b)
    order.push(b)
  }
  want.forEach(add)
  const pos: Record<string, Float32Array> = {}
  const Q = new THREE.Quaternion()
  const V = new THREE.Vector3()
  for (const b of order) {
    const a = (pos[b] = new Float32Array(n * 3))
    const p = parentOf(b, has)
    for (let f = 0; f < n; f++) {
      if (!p || !pos[p]) {
        const h = d.hips && d.hips.length >= n * 3 ? [d.hips[f * 3], d.hips[f * 3 + 1], d.hips[f * 3 + 2]] : rest.Hips
        a[f * 3] = h[0]
        a[f * 3 + 1] = h[1]
        a[f * 3 + 2] = h[2]
        continue
      }
      qOf(d.q[p], f, Q)
      V.set(rest[b][0] - rest[p][0], rest[b][1] - rest[p][1], rest[b][2] - rest[p][2]).applyQuaternion(Q)
      a[f * 3] = pos[p][f * 3] + V.x
      a[f * 3 + 1] = pos[p][f * 3 + 1] + V.y
      a[f * 3 + 2] = pos[p][f * 3 + 2] + V.z
    }
  }
  return pos
}

// ---------------------------------------------------------------- 1. pops
function detectPops(d: Raw, out: Incident[]) {
  const n = d.frames
  type Ev = { bone: string; f0: number; f1: number; deg: number; spike: boolean }
  const evs: Ev[] = []
  for (const k of Object.keys(d.q)) {
    if (!BODY(k)) continue
    const a = d.q[k]
    const j = new Array<number>(n).fill(0)
    for (let f = 1; f < n; f++) j[f] = angle(a, f - 1, f)
    const med = median(j.slice(1))
    const minDeg = /Head|Neck/.test(k) ? 6 : 9
    for (let f = 1; f < n; f++) {
      const thr = Math.max(minDeg, 3 * median(j.slice(Math.max(1, f - 6), Math.min(n, f + 7))), 5 * med)
      if (j[f] <= thr) continue
      let g = -1
      for (let h = f + 1; h <= Math.min(n - 1, f + 4); h++) if (j[h] > thr * 0.5 && angle(a, f - 1, h) < 0.35 * j[f]) { g = h; break }
      if (g > 0) {
        evs.push({ bone: k, f0: f, f1: g - 1, deg: j[f], spike: true })
        f = g
      } else evs.push({ bone: k, f0: f, f1: f, deg: j[f], spike: false })
    }
  }
  // merge events of the same category and kind that touch each other
  evs.sort((x, y) => (catOf(x.bone) < catOf(y.bone) ? -1 : catOf(x.bone) > catOf(y.bone) ? 1 : +x.spike - +y.spike || x.f0 - y.f0))
  const groups: { cat: Cat; spike: boolean; f0: number; f1: number; deg: number; bones: string[] }[] = []
  for (const e of evs) {
    const c = catOf(e.bone)
    const g = groups[groups.length - 1]
    if (g && g.cat === c && g.spike === e.spike && e.f0 <= g.f1 + 1) {
      g.f1 = Math.max(g.f1, e.f1)
      g.deg = Math.max(g.deg, e.deg)
      if (!g.bones.includes(e.bone)) g.bones.push(e.bone)
    } else groups.push({ cat: c, spike: e.spike, f0: e.f0, f1: e.f1, deg: e.deg, bones: [e.bone] })
  }
  for (const g of groups) {
    const sev = sevOf(g.deg, 25, 12)
    const rad = Math.max(3, Math.min(6, 2 + Math.ceil(g.deg / 10)))
    out.push({
      id: `pop:${g.bones[0]}:${g.f0}`,
      kind: 'pop',
      cat: g.cat,
      sev,
      bones: g.bones,
      f0: g.f0,
      f1: g.f1,
      value: g.deg,
      text: g.spike ? `Tirón en ${names(g.bones)}: un golpe de ${g.deg.toFixed(0)}° que vuelve enseguida (${range(g.f0, g.f1)}).` : `Salto brusco en ${names(g.bones)}: ${g.deg.toFixed(0)}° de golpe en el fotograma ${g.f0}.`,
      fix: g.spike
        ? { id: '', kind: 'interp', label: `Quitar el tirón (${names(g.bones)})`, safe: true, n, bones: g.bones, f0: g.f0, f1: g.f1 }
        : { id: '', kind: 'smooth', label: `Suavizar el salto (${names(g.bones)})`, safe: true, n, bones: g.bones, f0: g.f0 - 1, f1: g.f0, r: rad, fade: rad },
    })
  }
}

// ---------------------------------------------------------------- 2. arms through the body
type Shape = { name: string; a: THREE.Vector3; b: THREE.Vector3; r: number }
const segPoint = (p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, out: THREE.Vector3) => {
  const ab = new THREE.Vector3().subVectors(b, a)
  const l2 = ab.lengthSq()
  const t = l2 < 1e-12 ? 0 : Math.max(0, Math.min(1, new THREE.Vector3().subVectors(p, a).dot(ab) / l2))
  return out.copy(a).addScaledVector(ab, t)
}
const TH = 0.02 // metres inside a shape that count as «atraviesa»
const OUT = 0.004 // the fix leaves the point this far outside the surface

function detectPierce(d: Raw, rest: Rest, out: Incident[]) {
  const n = d.frames
  const sides = (['Left', 'Right'] as const).filter((s) => rest[`${s}UpperArm`] && rest[`${s}LowerArm`] && rest[`${s}Hand`] && d.q[`${s}UpperArm`] && d.q[`${s}LowerArm`] && d.q[`${s}Hand`])
  if (!sides.length || !rest.Neck || !rest.Spine || !rest.Head || !d.q.Spine) return
  const tip = (s: string) => (rest[`${s}MiddleProximal`] && d.q[`${s}MiddleProximal`] ? `${s}MiddleProximal` : null)
  const P = fk(d, rest, ['Hips', 'Spine', 'Neck', 'Head', 'LeftUpperLeg', 'LeftLowerLeg', 'RightUpperLeg', 'RightLowerLeg', ...sides.flatMap((s) => [`${s}UpperArm`, `${s}LowerArm`, `${s}Hand`, ...(tip(s) ? [tip(s)!] : [])])])
  if (!P.Spine || !P.Neck || !P.Head) return
  const sc = new THREE.Vector3(...rest.LeftUpperArm).distanceTo(new THREE.Vector3(...rest.RightUpperArm)) / 0.144 || 1
  const v = (b: string, f: number, o = new THREE.Vector3()) => o.set(P[b][f * 3], P[b][f * 3 + 1], P[b][f * 3 + 2])
  const shapesAt = (f: number): Shape[] => {
    const sh: Shape[] = []
    sh.push({ name: 'el torso', a: v('Spine', f), b: v('Neck', f), r: 0.062 * sc })
    const hd = v('Head', f).sub(v('Neck', f))
    const c = v('Head', f).addScaledVector(hd.length() > 1e-6 ? hd.normalize() : new THREE.Vector3(0, 1, 0), 0.06 * sc)
    sh.push({ name: 'la cabeza', a: c, b: c.clone(), r: 0.095 * sc })
    for (const s of ['Left', 'Right'] as const) if (P[`${s}UpperLeg`] && P[`${s}LowerLeg`]) sh.push({ name: 'un muslo', a: v(`${s}UpperLeg`, f), b: v(`${s}LowerLeg`, f), r: 0.029 * sc /* the core of the thigh: a hand resting on a lap is not a fault, only one sunk into the leg */ })
    return sh
  }
  const tmp = new THREE.Vector3()
  const depthOf = (p: THREE.Vector3, sh: Shape[]) => {
    let best = { depth: -1, n: new THREE.Vector3(0, 0, 1), name: '' }
    for (const s of sh) {
      const c = segPoint(p, s.a, s.b, tmp)
      const dist = p.distanceTo(c)
      const depth = s.r - dist
      if (depth > best.depth) best = { depth, n: dist > 1e-5 ? p.clone().sub(c).multiplyScalar(1 / dist) : new THREE.Vector3(0, 0, 1), name: s.name }
    }
    return best
  }
  const PART = ['codo', 'antebrazo', 'muñeca', 'mano'] as const
  type Rel = { E: THREE.Vector3; W: THREE.Vector3; H: THREE.Vector3 }
  const rel = (s: string): Rel => {
    const r = (a: string, b: string) => new THREE.Vector3(rest[b][0] - rest[a][0], rest[b][1] - rest[a][1], rest[b][2] - rest[a][2])
    const t = tip(s)
    return { E: r(`${s}UpperArm`, `${s}LowerArm`), W: r(`${s}LowerArm`, `${s}Hand`), H: t ? r(`${s}Hand`, t) : r(`${s}LowerArm`, `${s}Hand`).multiplyScalar(0.25) }
  }
  for (const s of sides) {
    const R = rel(s)
    const dq = (b: string, f: number) => qOf(d.q[b], f)
    const joints = (S: THREE.Vector3, Du: THREE.Quaternion, Dl: THREE.Quaternion, Dh: THREE.Quaternion) => {
      const E = S.clone().add(R.E.clone().applyQuaternion(Du))
      const W = E.clone().add(R.W.clone().applyQuaternion(Dl))
      const H = W.clone().add(R.H.clone().applyQuaternion(Dh))
      return [E, E.clone().add(W).multiplyScalar(0.5), W, H]
    }
    const worstOf = (pts: THREE.Vector3[], sh: Shape[]) => {
      let w = { depth: -1, i: 0, n: new THREE.Vector3(), name: '' }
      pts.forEach((p, i) => {
        const r = depthOf(p, sh)
        if (r.depth > w.depth) w = { depth: r.depth, i, n: r.n, name: r.name }
      })
      return w
    }
    const depth = new Array<number>(n).fill(0)
    const what = new Array<string>(n).fill('')
    for (let f = 0; f < n; f++) {
      const sh = shapesAt(f)
      const w = worstOf(joints(v(`${s}UpperArm`, f), dq(`${s}UpperArm`, f), dq(`${s}LowerArm`, f), dq(`${s}Hand`, f)), sh)
      depth[f] = w.depth
      what[f] = `${PART[w.i]} contra ${w.name}`
    }
    for (const [f0, f1] of runs(depth.map((x) => x > TH), 2, 2)) {
      let mx = 0
      let mf = f0
      for (let f = f0; f <= f1; f++) if (depth[f] > mx) { mx = depth[f]; mf = f }
      // the fix: per frame, the smallest rotations (forearm about the elbow first, then the whole arm about the shoulder) that leave every point outside
      const Ku: { f: number; x: number; y: number; z: number }[] = []
      const Kl: { f: number; x: number; y: number; z: number }[] = []
      const eu = new THREE.Euler()
      const fade = 4
      const zero = (f: number) => ({ f, x: 0, y: 0, z: 0 })
      if (f0 - fade >= 0) { Ku.push(zero(f0 - fade)); Kl.push(zero(f0 - fade)) }
      for (let f = f0; f <= f1; f++) {
        const S = v(`${s}UpperArm`, f)
        const Du0 = dq(`${s}UpperArm`, f)
        const Dl0 = dq(`${s}LowerArm`, f)
        let Du = Du0.clone()
        let Dl = Dl0.clone()
        let Dh = dq(`${s}Hand`, f)
        const sh = shapesAt(f)
        for (let it = 0; it < 8; it++) {
          const pts = joints(S, Du, Dl, Dh)
          const w = worstOf(pts, sh)
          if (w.depth <= -OUT * 0.5) break
          const upper = w.i === 0 || it >= 4
          const pivot = upper ? S : pts[0]
          const vv = pts[w.i].clone().sub(pivot)
          const len = vv.length()
          if (len < 1e-4) break
          const vt = pts[w.i].clone().addScaledVector(w.n, w.depth + OUT).sub(pivot).setLength(len)
          const Rr = new THREE.Quaternion().setFromUnitVectors(vv.multiplyScalar(1 / len), vt.multiplyScalar(1 / len))
          if (upper) Du = Rr.clone().multiply(Du)
          Dl = Rr.clone().multiply(Dl)
          Dh = Rr.clone().multiply(Dh)
        }
        const Ru = Du.clone().multiply(Du0.clone().invert())
        const Rl = Dl.clone().multiply(Ru.clone().multiply(Dl0).invert())
        Ku.push({ f, ...(([x, y, z]) => ({ x: x / DEG, y: y / DEG, z: z / DEG }))(eu.setFromQuaternion(Ru, 'XYZ').toArray() as number[]) })
        Kl.push({ f, ...(([x, y, z]) => ({ x: x / DEG, y: y / DEG, z: z / DEG }))(eu.setFromQuaternion(Rl, 'XYZ').toArray() as number[]) })
      }
      if (f1 + fade <= n - 1) { Ku.push(zero(f1 + fade)); Kl.push(zero(f1 + fade)) }
      const keys: Keys = { [`${s}UpperArm`]: { follow: true, k: Ku }, [`${s}LowerArm`]: { follow: true, k: Kl } }
      const hand = s === 'Left' ? 'izquierda' : 'derecha'
      out.push({
        id: `pierce:${s}:${f0}`,
        kind: 'pierce',
        cat: 'brazos',
        sev: sevOf(mx, 0.05 * sc, 0.03 * sc),
        bones: [`${s}UpperArm`, `${s}LowerArm`, `${s}Hand`],
        f0,
        f1,
        value: mx,
        text: `Brazo ${hand} atraviesa el cuerpo: ${what[mf]}, hasta ${(mx * 100).toFixed(1)} cm dentro (${range(f0, f1)}).`,
        fix: { id: '', kind: 'push', label: `Sacar el brazo ${hand} del cuerpo`, safe: true, n, bones: [`${s}UpperArm`, `${s}LowerArm`], f0: Math.max(0, f0 - fade), f1: Math.min(n - 1, f1 + fade), keys },
      })
    }
  }
}

// ---------------------------------------------------------------- 3. joint limits (+ 4. head turned against the torso)
function relVecs(d: Raw, parent: string, child: string) {
  const n = d.frames
  const P = new THREE.Quaternion()
  const C = new THREE.Quaternion()
  const r = new THREE.Quaternion()
  const out: THREE.Vector3[] = []
  for (let f = 0; f < n; f++) {
    qOf(d.q[parent], f, P)
    qOf(d.q[child], f, C)
    r.copy(P).invert().multiply(C)
    if (r.w < 0) r.set(-r.x, -r.y, -r.z, -r.w)
    const ang = 2 * Math.acos(Math.min(1, r.w))
    const s = Math.sqrt(Math.max(1e-12, 1 - r.w * r.w))
    out.push(new THREE.Vector3(r.x / s, r.y / s, r.z / s).multiplyScalar(ang))
  }
  return out
}
function detectLimits(d: Raw, rest: Rest, out: Incident[]) {
  const n = d.frames
  const has = (k: string) => !!d.q[k]
  // hinges: elbows (axis estimated from the clip itself) and knees (x axis, as in the leg model)
  for (const s of ['Left', 'Right'] as const) {
    const side = s === 'Left' ? 'izq.' : 'der.'
    const hinges: { parent: string; child: string; label: string; axis: THREE.Vector3 | null; lo: number; hi: number; cat: Cat }[] = [
      { parent: `${s}UpperArm`, child: `${s}LowerArm`, label: `Codo ${side}`, axis: null, lo: -8, hi: 160, cat: 'brazos' },
      { parent: `${s}UpperLeg`, child: `${s}LowerLeg`, label: `Rodilla ${side}`, axis: AX.clone(), lo: -3, hi: 155, cat: 'pies' },
    ]
    for (const h of hinges) {
      if (!has(h.parent) || !has(h.child)) continue
      const rv = relVecs(d, h.parent, h.child)
      let axis = h.axis
      if (!axis) {
        const sum = new THREE.Vector3()
        rv.forEach((x) => sum.add(x))
        if (Math.max(...rv.map((x) => x.length())) < 30 * DEG || sum.length() < 1e-6) continue
        axis = sum.normalize()
      }
      const flex = rv.map((x) => x.dot(axis!) / DEG)
      const bad = flex.map((x) => x < h.lo - 5 || x > h.hi + 5)
      for (const [f0, f1] of runs(bad, 2, 2)) {
        let ex = 0
        for (let f = f0; f <= f1; f++) if (Math.abs(flex[f] < h.lo ? flex[f] - h.lo : flex[f] - h.hi) > Math.abs(ex)) ex = flex[f] < h.lo ? flex[f] - h.lo : flex[f] - h.hi
        const hyper = ex < 0
        out.push({
          id: `limit:${h.child}:${f0}`,
          kind: 'limit',
          cat: h.cat,
          sev: sevOf(Math.abs(ex), 25, 10),
          bones: [h.child],
          f0,
          f1,
          value: Math.abs(ex),
          text: `${h.label} ${hyper ? 'hiperextendido' : 'doblado de más'}: ${Math.abs(ex).toFixed(0)}° fuera del límite (${range(f0, f1)}).`,
          fix: { id: '', kind: 'clamp', label: `Limitar ${h.label.toLowerCase()}`, safe: true, n, bones: [h.child], parent: h.parent, mode: 'hinge', axis: axis.toArray() as [number, number, number], lo: h.lo, hi: h.hi, f0, f1 },
        })
      }
    }
  }
  // total bend (no clean hinge): wrists and the head against the torso
  const chest = has('UpperChest') ? 'UpperChest' : 'Chest'
  const total: { parent: string; child: string; label: string; mid: number; hi: number; cat: Cat; kind: 'limit' | 'head' }[] = [
    { parent: `LeftLowerArm`, child: 'LeftHand', label: 'Muñeca izq.', mid: 95, hi: 125, cat: 'brazos', kind: 'limit' },
    { parent: `RightLowerArm`, child: 'RightHand', label: 'Muñeca der.', mid: 95, hi: 125, cat: 'brazos', kind: 'limit' },
    { parent: chest, child: 'Head', label: 'Cabeza respecto al torso', mid: 80, hi: 105, cat: 'cabeza', kind: 'head' },
  ]
  for (const t of total) {
    if (!has(t.parent) || !has(t.child)) continue
    const ang = relVecs(d, t.parent, t.child).map((x) => x.length() / DEG)
    for (const [f0, f1] of runs(ang.map((x) => x > t.mid), 2, 2)) {
      const mx = Math.max(...ang.slice(f0, f1 + 1))
      out.push({
        id: `${t.kind}:${t.child}:${f0}`,
        kind: t.kind,
        cat: t.cat,
        sev: sevOf(mx, t.hi, t.mid + 12),
        bones: [t.child],
        f0,
        f1,
        value: mx,
        text: `${t.label}: giro de ${mx.toFixed(0)}° (límite razonable ${t.mid}°) en ${range(f0, f1)}.`,
        fix: { id: '', kind: 'clamp', label: `Limitar ${t.label.toLowerCase()} a ${t.mid}°`, safe: true, n, bones: [t.child], parent: t.parent, mode: 'angle', hi: t.mid, f0, f1 },
      })
    }
  }
  // gaze: head pointing along +Z (towards the camera). Informative only.
  let gaze: number | null = null
  if (has('Head')) {
    const Q = new THREE.Quaternion()
    const Z = new THREE.Vector3()
    let sum = 0
    for (let f = 0; f < n; f++) {
      qOf(d.q.Head, f, Q)
      sum += Math.acos(Math.max(-1, Math.min(1, Z.set(0, 0, 1).applyQuaternion(Q).z))) / DEG
    }
    gaze = sum / n
    out.push({ id: 'gaze:Head:0', kind: 'gaze', cat: 'cabeza', sev: 'info', bones: ['Head'], f0: 0, f1: n - 1, value: gaze, text: `Mirada: la cabeza se desvía de media ${gaze.toFixed(0)}° de la cámara (+Z). Solo informativo.` })
  }
}

// ---------------------------------------------------------------- 5. feet & floor (legSeries / contacts from edit.ts)
function detectFeet(d: Raw, rest: Rest, sitting: boolean, out: Incident[], hasPlant: boolean) {
  const ser = legSeries(d, rest)
  if (!ser) return
  const n = d.frames
  const restAnkleY = Math.min(...(['LeftFoot', 'RightFoot'] as const).map((k) => rest[k]?.[1] ?? 0.116))
  const lowest = ser.ankleY[0].map((y, f) => Math.min(y, ser.ankleY[1][f]))
  const lowMin = Math.min(...lowest)
  const air = lowMin - restAnkleY > 0.08 // seated / hanging take: the feet never meet the floor, nothing to say
  if (!sitting && !air) {
    for (const [f0, f1] of runs(lowest.map((y) => y - restAnkleY < -0.02), 3, 2)) {
      const dp = restAnkleY - Math.min(...lowest.slice(f0, f1 + 1))
      out.push({ id: `sink:feet:${f0}`, kind: 'sink', cat: 'pies', sev: sevOf(dp, 0.05, 0.03), bones: ['LeftFoot', 'RightFoot'], f0, f1, value: dp, text: `Los pies se hunden hasta ${(dp * 100).toFixed(1)} cm bajo el suelo (${range(f0, f1)}). Prueba «Suelo falso» en Piernas.` })
    }
    const up = lowest.map((y) => y - restAnkleY > 0.03)
    if (up.filter(Boolean).length / n > 0.35) {
      const [f0, f1] = [up.indexOf(true), up.lastIndexOf(true)]
      out.push({ id: 'float:feet:0', kind: 'float', cat: 'pies', sev: 'media', bones: ['LeftFoot', 'RightFoot'], f0, f1, value: Math.round((up.filter(Boolean).length / n) * 100), text: `El pie más bajo está en el aire (más de 3 cm) el ${Math.round((up.filter(Boolean).length / n) * 100)}% del tiempo: parece flotar. Prueba «Suelo falso» en Piernas.` })
    }
  }
  if (!hasPlant) {
    ;(['Izquierdo', 'Derecho'] as const).forEach((side, i) => {
      const slide = new Array<number>(n).fill(0)
      for (let f = 1; f < n; f++)
        if (ser.ankleY[i][f] - restAnkleY < 0.04 && ser.ankleY[i][f - 1] - restAnkleY < 0.04) slide[f] = Math.hypot(ser.ankleXZ[i][f][0] - ser.ankleXZ[i][f - 1][0], ser.ankleXZ[i][f][1] - ser.ankleXZ[i][f - 1][1])
      for (const [f0, f1] of runs(slide.map((x) => x > 0.006), 3, 2)) {
        let m = 0
        for (let f = f0; f <= f1; f++) m += slide[f]
        if (m < 0.08) continue
        out.push({
          id: `slide:${i}:${f0}`,
          kind: 'slide',
          cat: 'pies',
          sev: sevOf(m, 0.25, 0.12),
          bones: [i ? 'RightFoot' : 'LeftFoot'],
          f0,
          f1,
          value: m,
          text: `Pie ${side.toLowerCase()} resbala ${m.toFixed(2)} m mientras está apoyado (${range(f0, f1)}).`,
          fix: { id: '', kind: 'legs', label: 'Fijar los pies al suelo', safe: false, n: 0, bones: [], f0, f1, legs: { plant: true } },
        })
      }
    })
  }
}

// ---------------------------------------------------------------- 6. loop seam and 7. rhythm
function detectTime(d: Raw, loop: boolean, out: Incident[]) {
  const n = d.frames
  if (loop && n > 8) {
    const gap = findLoop(d, 0, n - 1, 0).before // mean angle of the body bones + 1 cm of hips height = 1 degree, as in «Fijar el bucle perfecto»
    if (gap > 5) out.push({ id: 'loop:all:0', kind: 'loop', cat: 'tiempo', sev: sevOf(gap, 14, 8), bones: [], f0: Math.max(0, n - 8), f1: n - 1, value: gap, text: `El final no encaja con el principio (${gap.toFixed(1)}° de diferencia): al repetirse se nota el salto.`, fix: { id: '', kind: 'loop', label: 'Cerrar el bucle', safe: false, n: 0, bones: [], f0: 0, f1: n - 1 } })
  }
  const bones = Object.keys(d.q).filter(BODY)
  if (n < 12 || !bones.length) return
  const e = new Array<number>(n).fill(0)
  for (let f = 1; f < n; f++) {
    let s = 0
    for (const k of bones) s += angle(d.q[k], f - 1, f)
    e[f] = s / bones.length
  }
  const med = median(e.slice(1))
  // frozen stretches: the whole body stops dead (duplicated frames) for at least 6 frames while the clip is otherwise alive
  if (med > 0.15) {
    for (const [f0, f1] of runs(e.map((x, f) => f > 0 && x < Math.min(0.03, med * 0.1)), 6, 0)) {
      out.push({ id: `frozen:all:${f0}`, kind: 'frozen', cat: 'tiempo', sev: f1 - f0 + 1 >= 15 ? 'media' : 'baja', bones: [], f0, f1, value: f1 - f0 + 1, text: `Tramo congelado: el cuerpo se queda quieto ${f1 - f0 + 1} fotogramas (${range(f0, f1)}).` })
    }
  }
  // sudden accelerations of the whole body (single-bone pops are reported above)
  for (let f = 2; f < n - 1; f++) {
    const loc = median(e.slice(Math.max(1, f - 10), Math.min(n, f + 11)))
    if (e[f] > 1.5 && e[f] > 3.5 * loc && e[f] > 3 * med) {
      const last = out[out.length - 1]
      if (last && last.kind === 'accel' && f - last.f1 <= 2) {
        last.f1 = f
        last.value = Math.max(last.value, e[f])
        continue
      }
      out.push({ id: `accel:all:${f}`, kind: 'accel', cat: 'tiempo', sev: sevOf(e[f], 6, 3), bones: [], f0: f, f1: f, value: e[f], text: `Aceleración brusca de todo el cuerpo (${e[f].toFixed(1)}° por fotograma, lo normal aquí ${med.toFixed(1)}°) en el fotograma ${f}.` })
    }
  }
  for (const it of out) if (it.kind === 'accel' && !it.fix) it.fix = { id: '', kind: 'smooth', label: 'Suavizar el cuerpo en ese tramo', safe: true, n, bones, f0: it.f0 - 1, f1: it.f1, r: 3, fade: 4 }
}

// ---------------------------------------------------------------- entry point
export function scanClip(d: Raw, rest: Rest, o: { loop: boolean; sitting?: boolean; plant?: boolean }): ScanResult {
  const issues: Incident[] = []
  const n = d.frames
  const run = (fn: () => void) => {
    try {
      fn()
    } catch (err) {
      console.warn('scan', err)
    }
  }
  run(() => detectPops(d, issues))
  run(() => detectPierce(d, rest, issues))
  run(() => detectLimits(d, rest, issues))
  run(() => detectFeet(d, rest, !!o.sitting, issues, !!o.plant))
  run(() => detectTime(d, o.loop, issues))
  // pops already say it: drop whole-body accelerations that sit on top of one
  const pops = issues.filter((i) => i.kind === 'pop')
  const list = issues.filter((i) => !(i.kind === 'accel' && pops.some((p) => i.f0 <= p.f1 + 2 && i.f1 >= p.f0 - 2)))
  const sevRank: Record<Sev, number> = { alta: 0, media: 1, baja: 2, info: 3 }
  list.sort((a, b) => sevRank[a.sev] - sevRank[b.sev] || a.f0 - b.f0)
  const bad = new Array<boolean>(n).fill(false)
  for (const i of list) if (i.sev !== 'info' && i.kind !== 'float') for (let f = Math.max(0, i.f0); f <= Math.min(n - 1, i.f1); f++) bad[f] = true
  const gaze = list.find((i) => i.kind === 'gaze')?.value ?? null
  return { issues: list, frames: n, badFrames: bad.filter(Boolean).length, count: list.filter((i) => i.sev !== 'info').length, gaze }
}

