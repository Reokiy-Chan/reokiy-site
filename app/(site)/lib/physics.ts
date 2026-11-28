// Shared toy physics: throwable sticker balls and trampoline letters (springs).
// Used by the hero (#home) and the launch countdown (#cd). No DOM queries in here, callers own the elements.

/** A letter that behaves like a spring: y is how far it is pushed down (px), v its speed. l/r/t are in host px. */
export type Spring = { el: HTMLElement; l: number; r: number; t: number; y: number; v: number; b?: number }

/** Measures letters relative to `host`, keeping their current y/v. `t` is the top of the glyph, not of its line box. */
export function measureSprings(host: Element, els: HTMLElement[], prev: Spring[], glyph = 0.18): Spring[] {
  const hr = host.getBoundingClientRect()
  return els.map((el, i) => {
    const r = el.getBoundingClientRect()
    const o = prev[i]?.el === el ? prev[i] : undefined
    const y = o?.y ?? 0
    return { el, l: r.left - hr.left, r: r.right - hr.left, t: r.top - hr.top - y + r.height * glyph, y, v: o?.v ?? 0 }
  })
}

/** Pushes the letters near x (host px) by v, fading out over `reach` px. */
export function kickSprings(lts: Spring[], cx: number, v: number, reach = 340): void {
  for (const L of lts) {
    const d = Math.abs((L.l + L.r) / 2 - cx)
    if (d < reach) L.v += v * Math.max(0, 1 - d / reach)
  }
}

/** One frame of the springs. Writes `translate`/`scale`, so a `transform` wobble can still play on top. Returns true while any moves. */
export function stepSprings(lts: Spring[], k = 0.22, damp = 0.13): boolean {
  let moving = false
  for (const L of lts) {
    L.v += -k * L.y - damp * L.v // stiff, a little underdamped: two or three visible wobbles
    L.y += L.v
    if (Math.abs(L.y) < 0.05 && Math.abs(L.v) < 0.05) L.y = L.v = 0
    else moving = true
    L.el.style.translate = L.y ? `0 ${L.y.toFixed(1)}px` : ''
    L.el.style.scale = L.y ? `${(1 + L.y * 0.006).toFixed(3)} ${(1 - L.y * 0.008).toFixed(3)}` : ''
  }
  return moving
}

/** A throwable sticker. x/y = top-left in host px; v in px per 60 Hz frame; sq/sx = squash on the y/x axis (1 = round); t = last drag sample. */
export type Ball = { el: HTMLElement; x: number; y: number; vx: number; vy: number; drag: boolean; sq: number; sx: number; rot: number; ox: number; oy: number; lx: number; ly: number; t: number; lb: number }

export const makeBall = (el: HTMLElement, x: number, y: number, vx = 0, vy = 0): Ball => ({ el, x, y, vx, vy, drag: false, sq: 1, sx: 1, rot: 0, ox: 0, oy: 0, lx: 0, ly: 0, t: 0, lb: 0 })

export const paintBall = (s: Ball): void => {
  s.el.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) rotate(${s.rot.toFixed(1)}deg) scale(${(s.sx * (2 - s.sq)).toFixed(3)},${(s.sq * (2 - s.sx)).toFixed(3)})`
}

const VMAX = 40 // px per frame: fast enough to feel thrown, slow enough that nothing tunnels through a letter
const clampV = (v: number) => Math.max(-VMAX, Math.min(VMAX, v))

/**
 * Grab and throw with the pointer (captured, so it never sticks to the cursor). The throw velocity is the pointer's own
 * speed, time-normalised and smoothed over the last samples; holding still before letting go drops it dead.
 * With `still` (reduced motion) it only drags. Returns the cleanup.
 */
export function bindBall(s: Ball, host: HTMLElement, still: boolean, onGrab?: () => void, size = 0, power = 1.2): () => void {
  const down = (e: PointerEvent) => {
    if (e.button !== 0) return
    e.preventDefault() // no text selection or native image drag while throwing
    const r = host.getBoundingClientRect()
    s.drag = true
    try { s.el.setPointerCapture(e.pointerId) } catch {}
    s.ox = e.clientX - r.left - s.x; s.oy = e.clientY - r.top - s.y; s.lx = e.clientX; s.ly = e.clientY; s.t = performance.now(); s.vx = s.vy = 0; s.sq = 1.15
    onGrab?.()
  }
  const move = (e: PointerEvent) => {
    if (!s.drag) return
    const r = host.getBoundingClientRect(), now = performance.now()
    const f = Math.max(1, now - s.t) / (1000 / 60) // how many frames this sample spans
    s.vx = s.vx * 0.35 + ((e.clientX - s.lx) / f) * 0.65
    s.vy = s.vy * 0.35 + ((e.clientY - s.ly) / f) * 0.65
    s.lx = e.clientX; s.ly = e.clientY; s.t = now
    const S = size || s.el.offsetWidth
    s.x = Math.max(0, Math.min(r.width - S, e.clientX - r.left - s.ox))
    s.y = Math.max(0, Math.min(r.height - S, e.clientY - r.top - s.oy))
    if (still) paintBall(s)
  }
  const up = () => {
    if (!s.drag) return
    s.drag = false
    if (performance.now() - s.t > 80) s.vx = s.vy = 0 // held still, then let go: it just drops
    s.vx = clampV(s.vx * power); s.vy = clampV(s.vy * power)
    if (still) { s.sq = 1; paintBall(s) }
  }
  const evs: [string, (e: PointerEvent) => void][] = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['lostpointercapture', up]]
  for (const [k, f] of evs) s.el.addEventListener(k, f as EventListener)
  return () => { for (const [k, f] of evs) s.el.removeEventListener(k, f as EventListener) }
}

export type BallHit = { letter?: Spring; floor?: number; wall?: number }

/**
 * One 60 Hz step of a ball inside a W x H box (size S): gravity, landing on letters, bouncing off the edges, settling
 * on the floor without micro-bounces, squash recovery, paint. `floor`/`wall` = impact speed when it hit one.
 * fling (the hero): a letter sinks and throws the ball back up a bit harder, forever. Without it (the countdown) the
 * letter still sinks but the ball loses energy and rolls off instead of trampolining on the digits for ever.
 */
export function stepBall(s: Ball, lts: Spring[], W: number, H: number, S: number, fling = true): BallHit {
  const hit: BallHit = {}
  const e = fling ? 0.6 : 0.42, ew = fling ? 0.7 : 0.4 // bounciness of floor / walls: the countdown balls are heavier and easier to catch
  if (!s.drag) {
    const bot0 = s.y + S
    s.vy += 0.48; s.vx = fling ? clampV(s.vx * 0.995) : Math.max(-22, Math.min(22, s.vx * 0.997)); // countdown: sideways speed capped, almost no air drag (like the hero)
     s.vy = clampV(s.vy * 0.994)
    s.x += s.vx; s.y += s.vy; s.rot += s.vx * 1.5
    // countdown: the digits are fixed solid boxes (l/r/t..b). Resolve along the axis of least penetration, so a ball can
    // land on top, bounce off the sides or from below, and never tunnel whatever way it arrives.
    if (!fling) for (const L of lts) {
      const top = L.t + L.y, bot = L.b ?? top + S * 2
      if (s.x + S <= L.l || s.x >= L.r || s.y + S <= top || s.y >= bot) continue
      const up = (s.y + S - top) * 0.6, down = bot - s.y, lf = s.x + S - L.l, rt = L.r - s.x, m = Math.min(up, down, lf, rt)
      if (m === up) {
        const imp = s.vy
        s.y = top - S
        if (imp > 2) { L.v += Math.min(imp, 26) * 0.5; s.vy = -Math.min(Math.max(imp * 0.9, 10), 24); s.sq = 0.55; hit.letter = L } // trampoline like the hero: it keeps bouncing, never a single dead bounce
        else s.vy = Math.min(0, s.vy)
      } else if (m === down) { s.y = bot; s.vy = Math.abs(s.vy) * 0.3 }
      else if (m === lf) { s.x = L.l - S; s.vx = -Math.abs(s.vx) * 0.5; if (Math.abs(s.vx) > 3) s.sx = 0.6 }
      else { s.x = L.r; s.vx = Math.abs(s.vx) * 0.5; if (Math.abs(s.vx) > 3) s.sx = 0.6 }
    }
    if (fling && s.vy > 0) for (const L of lts) {
      const top = L.t + L.y // countdown: the digits are huge, so a ball already sunk up to 0.9 balls into one (dropped on it, or the digit sprang up under it) is lifted back on top instead of falling through
      if (bot0 <= top + (fling ? 6 : S * 1.3) && s.y + S >= top && s.x + S * 0.72 > L.l && s.x + S * 0.28 < L.r) {
        const imp = s.vy
        s.y = top - S
        if (fling) {
          L.v += Math.min(imp, 26) * 0.55 // the letter sinks under its weight
          s.vy = -Math.min(Math.max(imp * 1.08, 13), 30) // and flings it back up, a bit harder
        } else if (imp > 2.5) {
          // natural bounce: it keeps about half its speed, plus a bit if the digit is springing back up under it
          L.v += Math.min(imp, 26) * 0.5
          s.vy = -(imp * 0.55 + Math.max(0, -L.v) * 0.3)
        } else {
          s.vy = 0 // resting on the digit: no micro-bounce, it slides off the nearer edge instead
          const off = (s.x + S / 2 - (L.l + L.r) / 2) / Math.max(1, (L.r - L.l) / 2)
          s.vx = s.vx * 0.9 + Math.max(-1, Math.min(1, off)) * 0.18 // a slow roll toward the nearer edge, never a runaway push
        }
        if (fling || imp > 3) { s.sq = 0.55; hit.letter = L }
        break
      }
    }
    if (s.y >= H - S) {
      s.y = H - S
      s.lb = 0
      if (s.vy > 3) { s.sq = 0.55; hit.floor = s.vy }
      s.vy = s.vy > 1.5 ? -s.vy * e : 0 // a tiny bounce is no bounce: it rests
      s.vx *= s.vy === 0 ? (fling ? 0.95 : 0.9) : 0.88 // rolling friction while it rests
      if (Math.abs(s.vx) < 0.05) s.vx = 0
    }
    if (s.y < 0) { s.y = 0; s.vy = Math.abs(s.vy) * 0.6 }
    if (s.x < 0) { s.x = 0; if (Math.abs(s.vx) > 3) { s.sx = 0.55; hit.wall = Math.abs(s.vx) } s.vx = Math.abs(s.vx) * ew }
    if (s.x > W - S) { s.x = Math.max(0, W - S); if (Math.abs(s.vx) > 3) { s.sx = 0.55; hit.wall = Math.abs(s.vx) } s.vx = -Math.abs(s.vx) * ew }
  }
  s.sq += (1 - s.sq) * 0.18; s.sx += (1 - s.sx) * 0.18
  if (Math.abs(1 - s.sq) < 0.002) s.sq = 1
  if (Math.abs(1 - s.sx) < 0.002) s.sx = 1
  paintBall(s)
  return hit
}

/** Balls bump into each other (equal mass circles, a held ball counts as a wall). Returns true when any pair touched hard. */
export function collideBalls(bs: Ball[], S: number): boolean {
  let hard = false
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
    const a = bs[i], b = bs[j]
    const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy
    if (d2 >= S * S || d2 === 0) continue
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, over = (S - d) * 0.8
    const wa = a.drag ? 0 : b.drag ? 1 : 0.5, wb = b.drag ? 0 : a.drag ? 1 : 0.5
    a.x -= nx * over * wa; a.y -= ny * over * wa; b.x += nx * over * wb; b.y += ny * over * wb
    const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
    if (rel >= 0) continue // already separating
    const imp = (-rel > 2.5 ? 1.35 : 1) * -rel // bounce only when it hits hard, below that it is inelastic so piles settle
    if (!a.drag) { a.vx -= imp * nx * (b.drag ? 1 : 0.5); a.vy -= imp * ny * (b.drag ? 1 : 0.5) }
    if (!b.drag) { b.vx += imp * nx * (a.drag ? 1 : 0.5); b.vy += imp * ny * (a.drag ? 1 : 0.5) }
    if (-rel > 6) hard = true
  }
  return hard
}

/** Restarts a one-shot CSS class animation (the `.wob` jelly on hover). */
export const jelly = (s: Element | undefined, cls = 'wob'): void => {
  if (!s) return
  s.classList.remove(cls)
  void (s as HTMLElement).offsetWidth
  s.classList.add(cls)
}
