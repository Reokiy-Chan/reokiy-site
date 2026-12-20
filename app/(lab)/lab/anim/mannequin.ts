// Tiny animated mannequin for the clip browser: a stick-and-capsule figure posed by forward kinematics from a clip's body quaternions.
// Clip quaternions are WORLD-space rotations applied on top of the T-pose, so a segment's direction is simply q · (its T-pose direction):
// no skeleton, no THREE, no GLB needed, which makes it cheap enough to animate a dozen tiles at once.

type V3 = [number, number, number]
export type Tracks = { fps: number; frames: number; q: Record<string, Float32Array>; hips: Float32Array | null }

const BONES = ['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'LeftShoulder', 'LeftUpperArm', 'LeftLowerArm', 'LeftHand', 'RightShoulder', 'RightUpperArm', 'RightLowerArm', 'RightHand', 'LeftUpperLeg', 'LeftLowerLeg', 'LeftFoot', 'RightUpperLeg', 'RightLowerLeg', 'RightFoot']

const cache = new Map<string, Promise<Tracks | null>>()
/** Fetches a clip once and keeps only what the mannequin needs (a few KB instead of the whole take). `ver` busts the cache when the file changes. */
export function loadTracks(url: string, ver: number | string = ''): Promise<Tracks | null> {
  const k = `${url}#${ver}`
  let p = cache.get(k)
  if (!p) {
    p = fetch(url)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { fps: number; frames: number; hips?: number[]; q: Record<string, number[]> } | null) => {
        if (!d?.q || !d.frames) return null
        const q: Record<string, Float32Array> = {}
        for (const b of BONES) if (d.q[b]) q[b] = Float32Array.from(d.q[b])
        return { fps: d.fps, frames: d.frames, q, hips: d.hips ? Float32Array.from(d.hips) : null }
      })
      .catch(() => null)
    cache.set(k, p)
  }
  return p
}

const rot = (q: [number, number, number, number], v: V3): V3 => {
  const [x, y, z, w] = q
  const tx = 2 * (y * v[2] - z * v[1])
  const ty = 2 * (z * v[0] - x * v[2])
  const tz = 2 * (x * v[1] - y * v[0])
  return [v[0] + w * tx + (y * tz - z * ty), v[1] + w * ty + (z * tx - x * tz), v[2] + w * tz + (x * ty - y * tx)]
}
const slerpQ = (a: Float32Array, i: number, j: number, t: number): [number, number, number, number] => {
  let [ax, ay, az, aw] = [a[i], a[i + 1], a[i + 2], a[i + 3]]
  let [bx, by, bz, bw] = [a[j], a[j + 1], a[j + 2], a[j + 3]]
  let d = ax * bx + ay * by + az * bz + aw * bw
  if (d < 0) { bx = -bx; by = -by; bz = -bz; bw = -bw; d = -d }
  if (d > 0.9995) {
    const r: [number, number, number, number] = [ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t, aw + (bw - aw) * t]
    const n = Math.hypot(...r) || 1
    return [r[0] / n, r[1] / n, r[2] / n, r[3] / n]
  }
  const th = Math.acos(d)
  const s = Math.sin(th)
  const k0 = Math.sin((1 - t) * th) / s
  const k1 = Math.sin(t * th) / s
  return [ax * k0 + bx * k1, ay * k0 + by * k1, az * k0 + bz * k1, aw * k0 + bw * k1]
}

type Seg = { b: string; from: string; dir: V3; len: number; w: number; side: 0 | 1 | 2 }
const UP: V3 = [0, 1, 0]
const DOWN: V3 = [0, -1, 0]
const SEGS: Seg[] = [
  { b: 'Hips', from: 'hips', dir: UP, len: 0.08, w: 0.15, side: 0 },
  { b: 'Spine', from: 'Hips', dir: UP, len: 0.14, w: 0.15, side: 0 },
  { b: 'Chest', from: 'Spine', dir: UP, len: 0.22, w: 0.17, side: 0 },
  { b: 'Neck', from: 'Chest', dir: UP, len: 0.08, w: 0.05, side: 0 },
  { b: 'Head', from: 'Neck', dir: UP, len: 0.17, w: 0.0, side: 0 },
  { b: 'LeftShoulder', from: 'Chest', dir: [1, 0, 0], len: 0.09, w: 0.05, side: 1 },
  { b: 'LeftUpperArm', from: 'LeftShoulder', dir: [1, 0, 0], len: 0.27, w: 0.055, side: 1 },
  { b: 'LeftLowerArm', from: 'LeftUpperArm', dir: [1, 0, 0], len: 0.25, w: 0.045, side: 1 },
  { b: 'LeftHand', from: 'LeftLowerArm', dir: [1, 0, 0], len: 0.09, w: 0.04, side: 1 },
  { b: 'RightShoulder', from: 'Chest', dir: [-1, 0, 0], len: 0.09, w: 0.05, side: 2 },
  { b: 'RightUpperArm', from: 'RightShoulder', dir: [-1, 0, 0], len: 0.27, w: 0.055, side: 2 },
  { b: 'RightLowerArm', from: 'RightUpperArm', dir: [-1, 0, 0], len: 0.25, w: 0.045, side: 2 },
  { b: 'RightHand', from: 'RightLowerArm', dir: [-1, 0, 0], len: 0.09, w: 0.04, side: 2 },
  { b: 'LeftUpperLeg', from: 'legL', dir: DOWN, len: 0.4, w: 0.075, side: 1 },
  { b: 'LeftLowerLeg', from: 'LeftUpperLeg', dir: DOWN, len: 0.4, w: 0.06, side: 1 },
  { b: 'LeftFoot', from: 'LeftLowerLeg', dir: [0, -0.2, 0.98], len: 0.13, w: 0.05, side: 1 },
  { b: 'RightUpperLeg', from: 'legR', dir: DOWN, len: 0.4, w: 0.075, side: 2 },
  { b: 'RightLowerLeg', from: 'RightUpperLeg', dir: DOWN, len: 0.4, w: 0.06, side: 2 },
  { b: 'RightFoot', from: 'RightLowerLeg', dir: [0, -0.2, 0.98], len: 0.13, w: 0.05, side: 2 },
]

const YAW = (30 * Math.PI) / 180
const CY = Math.cos(YAW)
const SY = Math.sin(YAW)
const COL = ['#d9cdf5', '#7be0c3', '#b79cff'] // body, character's left, character's right

/** Draws the clip at time `t` (s, loops) on a 2D canvas. Scale: the figure's 1.85 m fits the canvas height. */
export function drawMannequin(cv: HTMLCanvasElement, tr: Tracks, t: number, accent?: string) {
  const ctx = cv.getContext('2d')
  if (!ctx) return
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const W = cv.clientWidth
  const H = cv.clientHeight
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr) }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, W, H)
  const dur = tr.frames / tr.fps
  const x = ((t % dur) / dur) * (tr.frames - 1)
  const f0 = Math.floor(x)
  const f1 = Math.min(tr.frames - 1, f0 + 1)
  const fr = x - f0
  const Q = (b: string): [number, number, number, number] => {
    const a = tr.q[b]
    return a ? slerpQ(a, f0 * 4, f1 * 4, fr) : [0, 0, 0, 1]
  }
  let hip: V3 = [0, 0.78, 0]
  if (tr.hips) {
    const h = tr.hips
    hip = [h[f0 * 3] + (h[f1 * 3] - h[f0 * 3]) * fr, h[f0 * 3 + 1] + (h[f1 * 3 + 1] - h[f0 * 3 + 1]) * fr, h[f0 * 3 + 2] + (h[f1 * 3 + 2] - h[f0 * 3 + 2]) * fr]
    hip = [0, Math.max(0.3, Math.min(1.3, hip[1])), 0] // stay in place: the tile shows the pose, not the travel
  }
  const qHips = Q('Hips')
  const pel = (s: number): V3 => { const o = rot(qHips, [s * 0.09, -0.04, 0]); return [hip[0] + o[0], hip[1] + o[1], hip[2] + o[2]] }
  const end: Record<string, V3> = {}
  const start: Record<string, V3> = {}
  end.hips = hip
  end.legL = pel(1)
  end.legR = pel(-1)
  for (const s of SEGS) {
    const a = end[s.from] ?? hip
    const d = rot(Q(s.b), s.dir)
    start[s.b] = a
    end[s.b] = [a[0] + d[0] * s.len, a[1] + d[1] * s.len, a[2] + d[2] * s.len]
  }
  const sc = H / 1.95
  const px = (p: V3): [number, number] => [W / 2 + (p[0] * CY + p[2] * SY) * sc, H - (p[1] + 0.06) * sc]
  // floor
  ctx.strokeStyle = 'rgba(155,123,255,.22)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(W * 0.1, H - 0.06 * sc)
  ctx.lineTo(W * 0.9, H - 0.06 * sc)
  ctx.stroke()
  ctx.lineCap = 'round'
  // far side first (the one pointing away from the camera after the yaw), so the near limbs overlap
  const order = [...SEGS].sort((a, b) => (start[a.b][2] * CY - start[a.b][0] * SY) - (start[b.b][2] * CY - start[b.b][0] * SY))
  for (const s of order) {
    if (s.b === 'Head') continue
    const [ax, ay] = px(start[s.b])
    const [bx, by] = px(end[s.b])
    ctx.strokeStyle = s.side === 0 ? COL[0] : s.side === 1 ? COL[1] : (accent ?? COL[2])
    ctx.lineWidth = Math.max(2, s.w * sc * 0.9)
    ctx.beginPath()
    ctx.moveTo(ax, ay)
    ctx.lineTo(bx, by)
    ctx.stroke()
  }
  // head: a ball around the middle of the head segment, with a nose tick so you can tell where she looks
  const hc: V3 = [(start.Head[0] + end.Head[0]) / 2, (start.Head[1] + end.Head[1]) / 2, (start.Head[2] + end.Head[2]) / 2]
  const [hx, hy] = px(hc)
  ctx.fillStyle = COL[0]
  ctx.beginPath()
  ctx.arc(hx, hy, 0.085 * sc, 0, Math.PI * 2)
  ctx.fill()
  const nose = rot(Q('Head'), [0, 0, 1])
  const [nx, ny] = px([hc[0] + nose[0] * 0.09, hc[1] + nose[1] * 0.09, hc[2] + nose[2] * 0.09])
  ctx.fillStyle = '#14111a'
  ctx.beginPath()
  ctx.arc(nx, ny, Math.max(1.3, 0.016 * sc), 0, Math.PI * 2)
  ctx.fill()
}
