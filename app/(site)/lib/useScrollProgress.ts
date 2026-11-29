'use client'
import { useEffect, useState, type RefObject } from 'react'

/** 0..1 scroll progress through a tall section (offsetHeight - innerHeight), rAF-throttled. */
export function useScrollProgress(ref: RefObject<HTMLElement | null>): number {
  const [p, setP] = useState(0)
  useEffect(() => {
    let raf = 0
    const calc = () => {
      raf = 0
      const el = ref.current
      if (!el) return
      const span = el.offsetHeight - innerHeight
      const top = el.getBoundingClientRect().top + scrollY
      const v = span > 0 ? Math.min(1, Math.max(0, (scrollY - top) / span)) : 0
      setP((o) => (o === v ? o : v))
    }
    const req = () => {
      if (!raf) raf = requestAnimationFrame(calc)
    }
    calc()
    addEventListener('scroll', req, { passive: true })
    addEventListener('resize', req)
    return () => {
      removeEventListener('scroll', req)
      removeEventListener('resize', req)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [ref])
  return p
}
