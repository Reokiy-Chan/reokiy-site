// Popup entrance and exit. A popup is a toy that comes OUT of something (the button you pressed, or her) and folds back INTO it:
// it leaves the origin squashed and rotated, stretches tall on the way (cartoon anticipation), lands with a little overshoot;
// closing it folds it in half, then it is sucked back into the origin. Reduced motion: short fades.
import { getPose } from '../mascot/director'
import { gagPose } from '../mascot/flags'
import { mascotOn } from '../mascot/presence'
import { reducedMotion } from './motion'

export type PopFrom = Element | DOMRect | null

const rectOf = (f: PopFrom): DOMRect | null => (f instanceof DOMRect ? f : f ? f.getBoundingClientRect() : null)

/** Offset from the dialog's centre to the origin's centre (0,0 without an origin). */
function toward(d: HTMLElement, f: PopFrom): { dx: number; dy: number } {
  const r = rectOf(f)
  if (!r) return { dx: 0, dy: 0 }
  const b = d.getBoundingClientRect()
  return { dx: r.left + r.width / 2 - (b.left + b.width / 2), dy: r.top + r.height / 2 - (b.top + b.height / 2) }
}

/** Where she is drawn right now (desktop with the 3D model only): the slot the stage marked `.has-3d`. */
export function mascotAnchor(): HTMLElement | null {
  if (!mascotOn()) return null
  const el = document.querySelector<HTMLElement>('.m.has-3d:not([data-twin])')
  const r = el?.getBoundingClientRect()
  return el && r && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth ? el : null
}

const isSlot = (f: PopFrom) => f instanceof Element && f.classList.contains('m')

/** She hands it over: only when she is idle, and only until the animation has landed. */
function handOver(): void {
  if (getPose() !== 'idle') return
  gagPose('popups:hand', 'paperPlane')
  setTimeout(() => { if (getPose() === 'paperPlane') gagPose('popups:hand', 'idle') }, 1300)
}

export function unfold(d: HTMLElement, from: PopFrom): Animation {
  if (reducedMotion()) return d.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 })
  const { dx, dy } = toward(d, from)
  if (isSlot(from)) handOver()
  else if (from instanceof Element) // the pressed button squishes as the popup leaves it
    from.animate([{ scale: '1' }, { scale: '.86 1.1' }, { scale: '1.08 .94' }, { scale: '1' }], { duration: 420, easing: 'ease-out' })
  const e = 'cubic-bezier(.2,.8,.3,1)'
  return d.animate(
    [
      { transform: `translate(${dx}px,${dy}px) scale(.06) rotate(-14deg)`, opacity: 0, offset: 0, easing: e },
      { transform: `translate(${dx * 0.2}px,${dy * 0.2}px) scale(.55,1.14) rotate(4deg)`, opacity: 1, offset: 0.45, easing: e },
      { transform: 'scale(1.05,.95)', offset: 0.72, easing: 'ease-out' },
      { transform: 'none', offset: 1 },
    ],
    { duration: 560 },
  )
}

export function fold(d: HTMLElement, from: PopFrom): Promise<unknown> {
  if (reducedMotion()) return d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120 }).finished.catch(() => {})
  const { dx, dy } = toward(d, from)
  return d
    .animate(
      [
        { transform: 'none', opacity: 1, offset: 0, easing: 'ease-out' },
        { transform: 'scale(.5,1.04) rotate(-3deg)', opacity: 1, offset: 0.38, easing: 'ease-in' },
        { transform: `translate(${dx}px,${dy}px) scale(.05) rotate(10deg)`, opacity: 0, offset: 1 },
      ],
      { duration: 340 },
    )
    .finished.catch(() => {})
}
