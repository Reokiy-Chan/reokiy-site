'use client'
// Mockup kit for the commissions-site directions. Lab only: not linked from the site, robots noindex.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import MascotLayer from '../../../(site)/components/MascotLayer'
import { setPose, type Pose } from '../../../(site)/mascot/director'
import { say } from '../../../(site)/mascot/bubble'
import '../../../(site)/styles/base.css'
import './kit.css'

export { setPose, say, type Pose }

export const TYPES = [
  { key: 'photo', name: 'photo set', price: '€25', how: 'fixed price', blurb: '5 edited shots, your world or mine', time: 'about a week' },
  { key: 'edit', name: 'avatar edit', price: 'from €40', how: 'quote after review', blurb: 'outfits, toggles, shaders, fixes', time: 'about 5 days' },
  { key: 'video', name: 'custom video', price: '€60', how: 'fixed price', blurb: '15 to 60 s, your script or mine', time: '2 to 3 weeks' },
]
export const ADDONS = ['+ rush · €15', '+ 3 extra shots · €10', '+ second outfit · €8']
export const STEPS = [
  { k: 'request', t: 'you ask', d: 'sign in with discord, pick a type, answer its questions, drop your references.' },
  { k: 'queue', t: 'you take a number', d: 'a live spot in line and an eta. the bot dms you when it moves.' },
  { k: 'deposit', t: 'half up front', d: 'paypal or ko-fi. i mark it paid and you see it on your order.' },
  { k: 'work', t: 'i make it', d: 'we talk through the bot, right in your dms. replies land on your order.' },
  { k: 'preview', t: 'you approve', d: 'a preview to say yes or ask for changes. two rounds included.' },
  { k: 'deliver', t: 'it’s yours ♡', d: 'pay the rest and get a redeem code with your files.' },
]
export const FAQ = ['when do i pay?', 'can i ask for changes?', 'what if the shop is full?', 'do i need discord?']
export const TOS = '50% up front · 18+ only · no reselling · credit me · refunds before work starts · i can say no to anything · [YOUR TERMS]'

/** Scroll progress 0..1 through a tall section whose child is sticky. */
export function usePin<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null)
  const [p, setP] = useState(0)
  useEffect(() => {
    let raf = 0
    const tick = () => {
      raf = 0
      const el = ref.current
      if (!el) return
      const r = el.getBoundingClientRect()
      const span = r.height - innerHeight
      setP(Math.min(1, Math.max(0, span > 0 ? -r.top / span : 0)))
    }
    const on = () => { if (!raf) raf = requestAnimationFrame(tick) }
    tick()
    addEventListener('scroll', on, { passive: true })
    addEventListener('resize', on)
    return () => { removeEventListener('scroll', on); removeEventListener('resize', on); cancelAnimationFrame(raf) }
  }, [])
  return [ref, p]
}

/** Fires once when the element is half in view. */
export function useSeen<T extends HTMLElement>(cb?: () => void): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T>(null)
  const [seen, setSeen] = useState(false)
  const cbRef = useRef(cb)
  cbRef.current = cb
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setSeen(true); cbRef.current?.() } else setSeen(false)
    }, { threshold: 0.5 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return [ref, seen]
}

/** A title that rises letter by letter when seen. */
export function Split({ text, className, as = 'h2' }: { text: string; className?: string; as?: 'h1' | 'h2' }) {
  const [ref, seen] = useSeen<HTMLHeadingElement>()
  const Tag = as
  return (
    <Tag ref={ref} className={`split ${seen ? 'in' : ''} ${className ?? ''}`} aria-label={text}>
      {text.split('\n').map((line, li) => (
        <span key={li} style={{ display: 'block' }}>
          {line.split(' ').map((word, wi, words) => (
            <span key={wi} style={{ display: 'inline-block', whiteSpace: 'nowrap' }}>
              {[...word].map((ch, ci) => (
                <span key={ci} className="ch" aria-hidden="true"><i style={{ transitionDelay: `${(li * 10 + wi * 4 + ci) * 28}ms` }}>{ch}</i></span>
              ))}
              {wi < words.length - 1 && ' '}
            </span>
          ))}
        </span>
      ))}
    </Tag>
  )
}

/** Page shell: nav pill, theme toggle, the real 3D mascot layer. */
export function Shell({ name, children, bar }: { name: string; children: ReactNode; bar?: (flip: (e: React.MouseEvent) => void, light: boolean) => ReactNode }) {
  const [light, setLight] = useState(false)
  useEffect(() => {
    document.body.classList.remove('locked')
    try { setLight(localStorage.getItem('rk-theme') === 'light') } catch {}
  }, [])
  useEffect(() => { document.documentElement.dataset.theme = light ? 'light' : 'dark' }, [light])
  const flip = (e: React.MouseEvent) => {
    const go = () => { setLight((v) => { try { localStorage.setItem('rk-theme', v ? 'dark' : 'light') } catch {} return !v }) }
    const d = document as Document & { startViewTransition?: (f: () => void) => { ready: Promise<void> } }
    if (!d.startViewTransition) return go()
    const x = e.clientX, y = e.clientY, r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    d.startViewTransition(go).ready.then(() => document.documentElement.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] }, { duration: 700, easing: 'cubic-bezier(.76,0,.24,1)', pseudoElement: '::view-transition-new(root)' }))
  }
  return (
    <div className="ck" data-dir={name}>
      {bar ? bar(flip, light) : <nav className="cknav glass">
        <span className="logo">reokiy<b> · commissions</b></span>
        <a href="#how">how it works</a><a href="#work">past work</a><a href="#reviews">reviews</a><a href="#faq">faq</a>
        <a className="dc" href="#login">sign in with discord</a>
        <button className="themebtn" onClick={flip} aria-label="switch theme">
          {light
            ? <svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg>
            : <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>}
        </button>
      </nav>}
      {children}
      <footer className="ckfoot">mockup · {name} · the mascot is the real site renderer</footer>
      <MascotLayer ready />
    </div>
  )
}
