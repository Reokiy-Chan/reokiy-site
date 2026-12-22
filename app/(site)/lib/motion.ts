export const reducedMotion = (): boolean =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

export const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

export const anim = (el: Element, kf: Keyframe[], o?: KeyframeAnimationOptions): Promise<void> =>
  el.animate(kf, Object.assign({ fill: 'forwards' as FillMode }, o)).finished.then(() => undefined)

/** Where she walks: -1 left, 1 right, 0 facing us. Her body goes in profile (data-uyaw) and her head stays turned to the visitor (data-hyaw). */
export const face = (slot: HTMLElement | null | undefined, dir: -1 | 0 | 1, deg = 82): void => {
  if (!slot) return
  slot.dataset.uyaw = String(-dir * deg)
  slot.dataset.hyaw = String(-dir * (deg - 12))
}

const cl = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))

export function confetti(host: HTMLElement, x: number, y: number, n = 26): void {
  const cs = ['#c41428', '#f0a0b8', '#fde8ef', '#e9c46a', '#9b59b6']
  for (let k = 0; k < n; k++) {
    const c = document.createElement('i')
    c.className = 'confetti'
    c.style.background = cs[k % 5]
    c.style.left = x + 'px'
    c.style.top = y + 'px'
    host.appendChild(c)
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2
    const v = 180 + Math.random() * 260
    c.animate(
      [
        { transform: 'none', opacity: 1 },
        { transform: `translate(${Math.cos(a) * v}px,${Math.sin(a) * v}px) rotate(${Math.random() * 720}deg)`, opacity: 1, offset: 0.5 },
        { transform: `translate(${Math.cos(a) * v * 1.3}px,${Math.sin(a) * v + 260}px) rotate(${Math.random() * 1080}deg)`, opacity: 0 },
      ],
      { duration: 1500 + Math.random() * 600, easing: 'cubic-bezier(.2,.7,.4,1)' },
    ).finished.then(() => c.remove(), () => c.remove())
  }
}

export function dust(host: HTMLElement, x: number, y: number, n = 9): void {
  for (let k = 0; k < n; k++) {
    const d = document.createElement('i')
    d.className = 'dust'
    const a = Math.PI + (k / (n - 1)) * Math.PI
    d.style.cssText = `left:${x - 17}px;top:${y - 17}px;--x:${Math.cos(a) * 90}px;--y:${Math.sin(a) * 40 - 10}px`
    host.appendChild(d)
    setTimeout(() => d.remove(), 950)
  }
}

const eio = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
let gliding = 0
let glideOn = false
/** True while a nav glide is scrolling. */
export const isGliding = (): boolean => glideOn
let cancelBound = false

/** Eased scroll to `target`, cancelled by wheel/touch; heading bump on arrival. */
export function glideTo(target: HTMLElement): void {
  if (!cancelBound) {
    cancelBound = true
    addEventListener('wheel', () => { gliding++; glideOn = false }, { passive: true })
    addEventListener('touchstart', () => { gliding++; glideOn = false }, { passive: true })
  }
  const y0 = scrollY
  const y1 = target.offsetTop
  const d = y1 - y0
  const id = ++gliding
  if (reducedMotion()) {
    scrollTo(0, y1)
    glideOn = false
    return
  }
  const dur = cl(600 + (Math.abs(d) / innerHeight) * 110, 600, 1500)
  glideOn = true
  const t0 = performance.now()
  const f = (now: number) => {
    if (id !== gliding) return
    const k = cl((now - t0) / dur)
    scrollTo(0, y0 + d * eio(k))
    if (k < 1) requestAnimationFrame(f)
    else {
      glideOn = false
      const h = [...target.querySelectorAll<HTMLElement>('h2,h1')].find((x) => x.offsetParent)
      h?.animate(
        [{ transform: 'none' }, { transform: 'scale(1.06,.9) translateY(6px)' }, { transform: 'scale(.97,1.05)' }, { transform: 'none' }],
        { duration: 700, easing: 'cubic-bezier(.34,1.56,.64,1)' },
      )
    }
  }
  requestAnimationFrame(f)
}
