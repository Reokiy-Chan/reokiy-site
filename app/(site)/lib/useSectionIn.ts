'use client'
import { useEffect, type RefObject } from 'react'

/**
 * Section hand-off: marks the section `data-in` once a quarter of a screen of it is visible (entrance), and
 * `data-past` while it is scrolled away above the viewport (exit). CSS in each section turns these into the seam,
 * the entrance and the palette hand-off; reduced motion just shows the final state.
 */
export function useSectionIn(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) el.setAttribute('data-in', '')
        const past = !e.isIntersecting && e.boundingClientRect.bottom < 0
        el.toggleAttribute('data-past', past)
      },
      { rootMargin: '0px 0px -25% 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [ref])
}
