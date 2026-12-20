// She flies from one slot to the next along a short arc. Pure geometry and timing: the stage draws her.

type Opts = {
  fromShot?: string
  toShot?: string
  /** Where the old slot was, when `from` is null: she starts just outside the screen edge nearest to it. */
  near?: DOMRect | null
  onFrame(box: DOMRect, shotT: number): void
  signal: AbortSignal
}

// cubic-bezier(.4,0,.2,1): eases in AND out (the old --expo ease left in a snap, which read as a jump between scenes)
const X1 = 0.4
const Y1 = 0
const X2 = 0.2
const Y2 = 1
const cub = (a: number, b: number, t: number) => 3 * a * (1 - t) * (1 - t) * t + 3 * b * (1 - t) * t * t + t * t * t
export const expo = (x: number): number => {
  if (x <= 0) return 0
  if (x >= 1) return 1
  let lo = 0
  let hi = 1
  for (let i = 0; i < 22; i++) {
    const m = (lo + hi) / 2
    if (cub(X1, X2, m) < x) lo = m
    else hi = m
  }
  return cub(Y1, Y2, (lo + hi) / 2)
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

/** A box of the target's size just outside the screen edge nearest to `near`. */
function edgeBox(near: DOMRect, like: DOMRect): DOMRect {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const cx = near.left + near.width / 2
  const cy = near.top + near.height / 2
  const w = like.width
  const h = like.height
  const d = [cx, vw - cx, cy, vh - cy]
  const m = Math.min(...d)
  const gap = 24
  const y = clamp(cy - h / 2, 0, Math.max(0, vh - h))
  const x = clamp(cx - w / 2, 0, Math.max(0, vw - w))
  if (m === d[0]) return new DOMRect(-w - gap, y, w, h)
  if (m === d[1]) return new DOMRect(vw + gap, y, w, h)
  if (m === d[2]) return new DOMRect(x, -h - gap, w, h)
  return new DOMRect(x, vh + gap, w, h)
}

/** Direction of the move, so the stage can pick the pose. */
export function direction(from: DOMRect, to: DOMRect): { dx: number; dy: number } {
  return { dx: to.left + to.width / 2 - (from.left + from.width / 2), dy: to.top + to.height / 2 - (from.top + from.height / 2) }
}

/** The start box a travel would use: the old rect, or an edge box when she comes from off screen. */
export function startBox(from: DOMRect | null, to: DOMRect, near?: DOMRect | null): DOMRect {
  return from ?? edgeBox(near ?? new DOMRect(window.innerWidth / 2, window.innerHeight, 1, 1), to)
}

/**
 * Animates her box from `from` to `to` (a function when the target itself moves, as a slot does while it arrives).
 * Resolves when she lands, or as soon as `signal` aborts.
 */
export function travel(from: DOMRect | null, to: DOMRect | (() => DOMRect), opts: Opts): Promise<void> {
  const target = typeof to === 'function' ? to : () => to
  const t0 = target()
  const a = startBox(from, t0, opts.near)
  const ac = { x: a.left + a.width / 2, y: a.top + a.height / 2 }
  const bc0 = { x: t0.left + t0.width / 2, y: t0.top + t0.height / 2 }
  const dist = Math.hypot(bc0.x - ac.x, bc0.y - ac.y)
  const dur = clamp(750 + dist / 2, 750, 1250)
  const arc = Math.min(160, dist / 4)
  return new Promise((resolve) => {
    if (opts.signal.aborted) return resolve()
    const start = performance.now()
    let raf = 0
    const done = () => {
      cancelAnimationFrame(raf)
      opts.signal.removeEventListener('abort', done)
      resolve()
    }
    opts.signal.addEventListener('abort', done, { once: true })
    const step = (now: number) => {
      if (opts.signal.aborted) return
      const u = clamp((now - start) / dur, 0, 1)
      const e = expo(u)
      const b = target()
      const bw = b.width
      const bh = b.height
      const cx = ac.x + (b.left + bw / 2 - ac.x) * e
      const cy = ac.y + (b.top + bh / 2 - ac.y) * e - arc * 4 * e * (1 - e)
      const w = a.width + (bw - a.width) * e
      const h = a.height + (bh - a.height) * e
      opts.onFrame(new DOMRect(cx - w / 2, cy - h / 2, w, h), e)
      if (u >= 1) {
        opts.signal.removeEventListener('abort', done)
        resolve()
      } else raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
  })
}
