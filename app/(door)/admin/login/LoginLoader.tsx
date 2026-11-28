'use client'
// Same intro screen as the site: the word drops, the counter follows the real 3D load, then the sheet fades off.
// It waits for her (up to 45 s) so the login never opens on an empty studio.
import { useEffect, useRef, useState } from 'react'
import { getLoad } from '../../../(site)/mascot/progress'

export default function LoginLoader() {
  const [gone, setGone] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [late, setLate] = useState(false)
  const count = useRef<HTMLSpanElement>(null)
  const bar = useRef<HTMLElement>(null)

  useEffect(() => {
    const t0 = Date.now()
    let n = 0
    let ending = false
    const timers: ReturnType<typeof setTimeout>[] = []
    const show = (v: number) => {
      if (count.current) count.current.textContent = String(v).padStart(2, '0')
      if (bar.current) bar.current.style.width = v + '%'
    }
    const end = () => {
      if (ending) return
      ending = true
      show(100)
      timers.push(setTimeout(() => setLeaving(true), 350), setTimeout(() => setGone(true), 1000))
    }
    const iv = setInterval(() => {
      const l = getLoad()
      const real = l.state !== 'off'
      const target = real ? l.pct : 100
      n = Math.min(100, Math.max(n, n + Math.ceil((target - n) * 0.06)))
      if (!ending) show(n)
      const age = Date.now() - t0
      if (age > 9500) setLate(true)
      if (age >= 1200 && n >= 100 && (!real || l.state === 'ready')) { clearInterval(iv); end() }
      else if (age >= 45000) { clearInterval(iv); end() }
    }, 45)
    return () => { clearInterval(iv); timers.forEach(clearTimeout) }
  }, [])

  if (gone) return null
  return (
    <div className={leaving ? 'lgl leave' : 'lgl'} role="status" aria-label="Loading">
      <div className="lglword">{[...'reokiy'].map((c, i) => <span key={i} style={{ animationDelay: `${200 + i * 90}ms` }}>{c}</span>)}</div>
      <span className="lglhint" aria-live="polite">{late ? 'still waking her up…' : 'warming up the studio…'}</span>
      <span className="lglcount" ref={count}>00</span>
      <div className="lglbar"><i ref={bar} /></div>
    </div>
  )
}
