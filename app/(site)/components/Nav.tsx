'use client'
import { useEffect, useRef } from 'react'
import { glideTo } from '../lib/motion'
import ThemeToggle from './ThemeToggle'
import ProfileMenu from './ProfileMenu'
import '../styles/sections/nav.css'

const LINKS = ['home', 'avatars', 'journey', 'collabs', 'stats', 'commissions', 'raffles', 'music', 'links']

export default function Nav() {
  const ref = useRef<HTMLElement>(null)

  useEffect(() => {
    const links = [...ref.current!.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')]
    const secs = links.map((a) => [a, document.querySelector<HTMLElement>(a.getAttribute('href')!)] as const)
    let raf = 0
    const upd = () => {
      raf = 0
      const c = scrollY + innerHeight / 2
      secs.forEach(([a, s]) => s && a.classList.toggle('on', c >= s.offsetTop && c < s.offsetTop + s.offsetHeight))
      // narrow screens: the pill scrolls sideways, keep the current link in view
      const nav = ref.current!
      const cur = links.find((a) => a.classList.contains('on'))
      if (cur && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: cur.offsetLeft - (nav.clientWidth - cur.offsetWidth) / 2 })
    }
    const req = () => { if (!raf) raf = requestAnimationFrame(upd) }
    upd()
    addEventListener('scroll', req, { passive: true })
    addEventListener('resize', req)
    return () => {
      removeEventListener('scroll', req)
      removeEventListener('resize', req)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <nav id="nav" className="nav glass" ref={ref}>
      <span className="logo">reokiy</span>
      {LINKS.map((id) => (
        <a
          key={id}
          href={`#${id}`}
          onClick={(e) => {
            e.preventDefault()
            const t = document.getElementById(id)
            if (t) glideTo(t)
          }}
        >
          {id}
        </a>
      ))}
      <ThemeToggle />
      <ProfileMenu />
    </nav>
  )
}
