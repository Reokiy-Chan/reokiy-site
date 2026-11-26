'use client'
// Your discord picture in the top bar (main site and commissions). Click it and she grabs the bar and drops,
// dragging your menu down like a blind with her weight: your orders, notifications, sign out.
// She is drawn by her twin, so the real her stays wherever she was on the page.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import MascotSlot from './MascotSlot'
import { setTwinPose } from '../mascot/director'
import { say } from '../mascot/bubble'
import { COMMISSIONS_URL } from '../lib/commissionsUrl'
import '../styles/sections/profile.css'

type Order = { id: string; number: number; what: string; status: string; step: number; of: number; done: boolean; news: number }
type Me = { name: string; pfp: string | null; orders: Order[] }
const FALLBACK = 'https://cdn.discordapp.com/embed/avatars/0.png'
const num = (n: number) => `#${String(n).padStart(4, '0')}`

export default function ProfileMenu() {
  const [me, setMe] = useState<Me | null | undefined>(undefined) // undefined: still asking
  const [open, setOpen] = useState(false)
  const [here, setHere] = useState('')
  const btn = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setHere(location.href)
    fetch('/api/me', { cache: 'no-store' }).then((r) => r.json()).then((d) => setMe(d.me ?? null)).catch(() => setMe(null))
  }, [])

  useEffect(() => {
    if (!open) return
    setTwinPose('hangNav')
    const t = setTimeout(() => say('hngh. here', { ms: 1800 }), 500)
    panel.current?.querySelector<HTMLElement>('a,button')?.focus({ preventScroll: true })
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    addEventListener('keydown', esc)
    return () => { clearTimeout(t); removeEventListener('keydown', esc); setTwinPose('idle'); btn.current?.focus({ preventScroll: true }) }
  }, [open])

  if (me === undefined) return <span className="pfme wait" aria-hidden="true" />
  if (!me) return <a className="pfme in" href={`/api/auth/discord/login?returnTo=${encodeURIComponent(here)}`}>sign in</a>

  const news = me.orders.reduce((n, o) => n + o.news, 0)
  const live = me.orders.find((o) => !o.done)
  return (
    <>
      <button ref={btn} className={open ? 'pfme on' : 'pfme'} onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="pfb" aria-label="your profile">
        <img src={me.pfp ?? FALLBACK} alt="" />
        {news > 0 && <i className="dot" />}
      </button>
      {createPortal(
        <>
          {open && <button className="pfscrim" aria-label="close" tabIndex={-1} onClick={() => setOpen(false)} />}
          <div id="pfb" ref={panel} className={open ? 'on' : undefined} aria-hidden={!open} inert={!open}>
            <div className="pmenu">
              <div className="who">
                <img src={me.pfp ?? FALLBACK} alt="" />
                <div><b>{me.name}</b><small>signed in with discord</small></div>
              </div>
              <span className="kick">your orders</span>
              {me.orders.length ? (
                <ul className="orders">
                  {me.orders.map((o) => (
                    <li key={o.id} className={o === live ? 'cur' : undefined}>
                      <a href={`${COMMISSIONS_URL}/?o=${o.id}`}>
                        <span className="oid">{num(o.number)}</span><b>{o.what}</b>
                        <em>{o.status}{o.news > 0 && <span className="new">{o.news} new</span>}</em>
                        <i className="bar"><i style={{ width: `${Math.max(0, (o.step / o.of) * 100)}%` }} /></i>
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="none">nothing yet. <a href={COMMISSIONS_URL}>open the shop ↗</a></p>
              )}
              <div className="pfoot">
                <a href={COMMISSIONS_URL}>commissions ↗</a>
                <a className="out" href={`/api/auth/discord/logout?returnTo=${encodeURIComponent(here)}`}>sign out</a>
              </div>
            </div>
            <div className="pull" aria-hidden="true"><i /></div>
            <MascotSlot id="pfhang" w={300} h={480} shot="full" twin away={!open} className="pfhang" label="3D mascot (holding the menu down)" />
          </div>
        </>,
        document.body,
      )}
    </>
  )
}
