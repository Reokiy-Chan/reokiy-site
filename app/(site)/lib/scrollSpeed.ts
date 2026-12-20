// Scroll speed, shared: one passive listener measures px/s (smoothed) and flags <html data-fast> while the visitor is flying through the page.
// CSS uses the flag to skip entrance choreography (sections that scroll past in a blink never stay half-drawn), and the "slow down" gag listens to it.
let started = false
let speed = 0 // smoothed px/s
let lastY = 0, lastT = 0
let fastSince = 0
let off = 0
const subs = new Set<(s: number, sustainedMs: number) => void>()
export const FAST = 2600 // px/s: a hard wheel flick or a dragged scrollbar
export const getScrollSpeed = () => speed

function on() {
  const t = performance.now(), y = scrollY
  const dt = Math.max(1, t - lastT)
  const v = (Math.abs(y - lastY) / dt) * 1000
  speed += (v - speed) * 0.35
  lastY = y; lastT = t
  const el = document.documentElement
  if (speed > FAST * 0.7) { if (!fastSince) fastSince = t; if (!el.hasAttribute('data-fast')) el.setAttribute('data-fast', '') }
  clearTimeout(off)
  off = window.setTimeout(() => { speed = 0; fastSince = 0; el.removeAttribute('data-fast'); subs.forEach((f) => f(0, 0)) }, 220)
  subs.forEach((f) => f(speed, fastSince ? t - fastSince : 0))
}

/** Starts the shared listener (idempotent) and subscribes; returns the unsubscribe. */
export function onScrollSpeed(cb: (speed: number, sustainedMs: number) => void): () => void {
  if (!started && typeof window !== 'undefined') {
    started = true
    lastY = scrollY; lastT = performance.now()
    addEventListener('scroll', on, { passive: true })
  }
  subs.add(cb)
  return () => { subs.delete(cb) }
}
