'use client'
import { useEffect, useState, type MouseEvent } from 'react'
import { reducedMotion } from '../lib/motion'

const sun = (
  <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
)
const moon = (
  <svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg>
)

type VT = (cb: () => void) => { ready: Promise<void>; finished?: Promise<void> }

export default function ThemeToggle() {
  const [light, setLight] = useState(false)
  useEffect(() => {
    setLight(document.documentElement.dataset.theme === 'light')
  }, [])

  const click = (e: MouseEvent) => {
    const root = document.documentElement
    const flip = () => {
      const next = root.dataset.theme === 'light' ? 'dark' : 'light'
      root.dataset.theme = next
      setLight(next === 'light')
      try { localStorage.setItem('rk-theme', next) } catch {}
    }
    const vt = (document as unknown as { startViewTransition?: VT }).startViewTransition
    if (!vt || reducedMotion() || location.search.includes('novt')) { flip(); return } // ?novt: no circle reveal (to tell whether the page transition is what freezes a slow machine)
    const x = e.clientX, y = e.clientY
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    root.dataset.vt = 'theme' // base.css drops the page-transition names while the circle runs
    const t = vt.call(document, flip)
    t.finished?.finally(() => { delete root.dataset.vt })
    t.ready.then(() =>
      root.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 700, easing: 'cubic-bezier(.76,0,.24,1)', pseudoElement: '::view-transition-new(root)' },
      ),
    ).catch(() => {})
  }

  return (
    <button className="themebtn" title="switch theme" onClick={click}>
      {light ? moon : sun}
    </button>
  )
}
