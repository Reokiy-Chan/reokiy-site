'use client'
// Your discord picture in the top bar (main site and commissions). Click it and she grabs the bar and drops,
// dragging your menu down like a blind with her weight: your orders, notifications, sign out.
// She is drawn by her twin, so the real her stays wherever she was on the page.
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import MascotSlot from './MascotSlot'
import { setTwinPose } from '../mascot/director'
import { gagOff } from '../mascot/flags'
import { say } from '../mascot/bubble'
import { mainUrl, useCommissionsUrl } from '../lib/commissionsUrl'
import { markReturning } from '../lib/returning'
import '../styles/sections/profile.css'

import type { ActiveOrderSummary } from '../../lib/commissions/orders'
type Me = { name: string; pfp: string | null; orders: ActiveOrderSummary[]; adminAccess?: boolean }
const FALLBACK = 'https://cdn.discordapp.com/embed/avatars/0.png'
const AUTH_MSG: Record<string, string> = {
  config: 'sign in is not set up here yet: DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET are missing (see .env.example).',
  denied: 'sign in cancelled. no worries, try again whenever.',
  state: 'that sign in expired or could not be verified. please try again.',
  failed: 'discord did not let us in. if this keeps happening, the redirect URL is probably not registered in the developer portal.',
}
const num = (n: number) => `#${String(n).padStart(4, '0')}`

export default function ProfileMenu() {
  const COMMISSIONS_URL = useCommissionsUrl()
  const [me, setMe] = useState<Me | null | undefined>(undefined) // undefined: still asking
  const [open, setOpen] = useState(false)
  const [here, setHere] = useState('')
  const [notice, setNotice] = useState('')
  const router = useRouter()
  const btn = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setHere(location.href)
    const u = new URL(location.href)
    const ae = u.searchParams.get('autherr')
    if (ae) { // back from a failed sign in: say why, and clean the url without reloading
      setNotice(AUTH_MSG[ae] ?? AUTH_MSG.failed)
      u.searchParams.delete('autherr')
      history.replaceState(history.state, '', u.pathname + u.search + u.hash)
    }
  }, [])

  useEffect(() => {
    let stopped = false
    let request = 0
    let hasAccount = false
    const load = async () => {
      const current = ++request
      try {
        const r = await fetch('/api/me', { cache: 'no-store' })
        if (!r.ok) throw new Error('profile unavailable')
        const d = await r.json()
        if (!stopped && current === request) {
          hasAccount = !!d.me
          setMe(d.me ?? null)
        }
      } catch {
        if (!stopped && current === request) setMe((previous) => previous === undefined ? null : previous)
      }
    }
    void load()
    // orders change while the page is open (you just sent one, she moved it): refresh quietly, never reload
    const again = () => { if (document.visibilityState === 'visible') void load() }
    const t = setInterval(() => { if (hasAccount) again() }, open ? 5000 : 30_000)
    document.addEventListener('visibilitychange', again)
    window.addEventListener('ck:sent', again)
    window.addEventListener('ck:orders-changed', again)
    return () => { stopped = true; clearInterval(t); document.removeEventListener('visibilitychange', again); window.removeEventListener('ck:sent', again); window.removeEventListener('ck:orders-changed', again) }
  }, [open])

  useEffect(() => {
    if (!open) return
    if (!gagOff('gag:profile')) setTwinPose('hangNav')
    const t = setTimeout(() => say('hngh. here', { ms: 1800 }), 500)
    panel.current?.querySelector<HTMLElement>('a,button')?.focus({ preventScroll: true })
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    addEventListener('keydown', esc)
    return () => { clearTimeout(t); removeEventListener('keydown', esc); setTwinPose('idle'); btn.current?.focus({ preventScroll: true }) }
  }, [open])

  // sign out without leaving the page: clear the cookie, drop the session state, close the menu,
  // and let the server components that read the session (the commissions page) re-render in place.
  const signOut = async (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault()
    setOpen(false)
    try {
      const r = await fetch('/api/auth/discord/logout', { method: 'POST' })
      if (!r.ok) throw new Error()
      setMe(null)
      router.refresh()
    } catch { location.href = e.currentTarget.href } // network hiccup: fall back to the plain redirect
  }
  // sign in leaves for discord (intrinsic); capture where you are right now so you come back to the same spot
  const signIn = (e: MouseEvent<HTMLAnchorElement>) => {
    markReturning()
    e.currentTarget.href = `/api/auth/discord/login?returnTo=${encodeURIComponent(location.pathname + location.search + location.hash)}`
  }

  const toast = notice && createPortal(
    <div className="pfnote" role="alert"><span>{notice}</span><button onClick={() => setNotice('')} aria-label="dismiss">✕</button></div>,
    document.body,
  )
  if (me === undefined) return <><span className="pfme wait" aria-hidden="true" />{toast}</>
  if (!me) return <><a className="pfme in" onClick={signIn} href={`/api/auth/discord/login?returnTo=${encodeURIComponent(here)}`}>sign in</a>{toast}</>

  const news = me.orders.reduce((n, o) => n + o.news, 0)
  const live = me.orders[0]
  return (
    <>
      {toast}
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
                      <a href={`${COMMISSIONS_URL}?o=${encodeURIComponent(o.id)}`}>
                        <span className="oid">{num(o.number)}</span><b>{o.what}</b>
                        <em>{o.status}{o.news > 0 && <span className="new">{o.news} new</span>}</em>
                        <i className="bar"><i style={{ width: `${Math.max(0, (o.step / o.of) * 100)}%` }} /></i>
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="none">no active orders. <a href={COMMISSIONS_URL}>open the shop ↗</a></p>
              )}
              <div className="pfoot">
                <a href={COMMISSIONS_URL}>commissions ↗</a>
                {me.adminAccess && <a href={`${mainUrl()}/admin`}>admin ↗</a>}
                <a className="out" onClick={signOut} href={`/api/auth/discord/logout?returnTo=${encodeURIComponent(here)}`}>sign out</a>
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
