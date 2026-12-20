'use client'
import { useEffect, type RefObject } from 'react'
import { getPose } from '../mascot/director'
import { gagPose } from '../mascot/flags'
import { mascotOn } from '../mascot/presence'
import { clamp, eInOut } from './stageKit'

/**
 * The hero closes like the iris at the end of a cartoon: as you scroll, a circle shrinks onto her (the 3D mascot's slot on
 * desktop, the glass panel on phones) and the rest goes black, rimmed in pink, while the family strips rise behind it.
 * Scroll drives it through three vars on the section (--iris-x/y/r) plus --iris-r0/--iris-k for the rim; home.css draws it.
 * Desktop: she waves goodbye from inside the circle. Reduced motion: nothing (the hero just scrolls away).
 */
export function useHeroIris(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const mq = matchMedia('(prefers-reduced-motion: reduce)')
    let raf = 0
    let active = false
    let waved = false
    const clear = () => {
      active = false
      el.removeAttribute('data-iris')
      for (const v of ['x', 'y', 'r', 'r0', 'k']) el.style.removeProperty(`--iris-${v}`)
      if (waved) {
        waved = false
        if (getPose() === 'waveHero') gagPose('hero:iris', 'idle')
      }
    }
    const frame = () => {
      raf = 0
      const h = innerHeight
      const p = mq.matches ? 0 : clamp((scrollY - h * 0.08) / (h * 0.74))
      if (p <= 0 || document.body.classList.contains('locked')) return active ? clear() : undefined
      const sec = el.getBoundingClientRect()
      const slot = mascotOn() ? el.querySelector<HTMLElement>('#hm') : null
      const t = (slot ?? el.querySelector<HTMLElement>('.hero-panel'))?.getBoundingClientRect()
      if (!t) return
      const cx = t.left + t.width / 2 - sec.left
      const cy = t.top + t.height / 2 - sec.top
      const r0 = Math.hypot(Math.max(cx, sec.width - cx), Math.max(cy, sec.height - cy))
      const k = 1 - eInOut(p)
      active = true
      el.setAttribute('data-iris', '')
      el.style.setProperty('--iris-x', `${cx.toFixed(1)}px`)
      el.style.setProperty('--iris-y', `${cy.toFixed(1)}px`)
      el.style.setProperty('--iris-r0', `${r0.toFixed(0)}px`)
      el.style.setProperty('--iris-r', `${(r0 * k).toFixed(1)}px`)
      el.style.setProperty('--iris-k', k.toFixed(3))
      if (slot && p > 0.25 && !waved && sec.bottom > innerHeight * 0.2 && getPose() === 'idle') {
        waved = true
        gagPose('hero:iris', 'waveHero')
      } else if (waved && sec.bottom < innerHeight * 0.2) {
        // she has scrolled away: the goodbye must not outlive the hero (it used to hold until another section took the pose)
        waved = false
        if (getPose() === 'waveHero') gagPose('hero:iris', 'idle')
      } else if (waved && p < 0.2) {
        waved = false
        if (getPose() === 'waveHero') gagPose('hero:iris', 'idle')
      }
    }
    const req = () => { if (!raf) raf = requestAnimationFrame(frame) }
    addEventListener('scroll', req, { passive: true })
    addEventListener('resize', req)
    mq.addEventListener('change', req)
    req()
    return () => {
      removeEventListener('scroll', req)
      removeEventListener('resize', req)
      mq.removeEventListener('change', req)
      if (raf) cancelAnimationFrame(raf)
      clear()
    }
  }, [ref])
}
