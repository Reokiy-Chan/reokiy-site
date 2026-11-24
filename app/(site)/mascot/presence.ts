// Whether the 3D mascot is on this visit: motion allowed, a wide screen and the model loaded.
// Sections behave exactly as before without her when this is false.
import { getLoad, onLoad } from './progress'

const wide = () => typeof matchMedia !== 'undefined' && matchMedia('(min-width: 768px)').matches
const calm = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

export function mascotOn(): boolean {
  if (typeof window === 'undefined') return false
  return !calm() && wide() && getLoad().state === 'ready'
}

export function onMascotOn(cb: (on: boolean) => void): () => void {
  let cur = mascotOn()
  const check = () => {
    const n = mascotOn()
    if (n === cur) return
    cur = n
    cb(n)
  }
  const mqs = [matchMedia('(min-width: 768px)'), matchMedia('(prefers-reduced-motion: reduce)')]
  mqs.forEach((m) => m.addEventListener('change', check))
  const off = onLoad(check)
  return () => {
    mqs.forEach((m) => m.removeEventListener('change', check))
    off()
  }
}

// Which sections the current nav glide has swept past: a glide through two or more means she ran to catch up.
const crossed = new Map<string, { at: number; gliding: boolean }>()
export function noteCross(id: string, gliding: boolean): void {
  crossed.set(id, { at: Date.now(), gliding })
}
/** True when this section arrived at the end of a glide that swept past at least one other. */
export function glidePassed(id: string): boolean {
  const now = Date.now()
  let n = 0
  crossed.forEach((v, k) => {
    if (v.gliding && now - v.at < 9000 && k !== id) n++
  })
  return n >= 1
}
export function clearCross(): void {
  crossed.clear()
}
