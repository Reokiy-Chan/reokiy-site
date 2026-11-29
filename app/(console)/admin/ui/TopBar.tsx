'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { HomeData } from '../lib/types'
import AccountModal from './AccountModal'

interface Props {
  status: HomeData['status']
  say: (text: string) => void
  toast: (text: string) => void
}

interface Me { name?: string; avatar?: string }

const STATUS_TEXT = { quiet: 'all quiet', attack: 'under attack', maintenance: 'maintenance' } as const

export default function TopBar({ status, say, toast }: Props) {
  const [isLive, setIsLive] = useState(false)
  const [ask, setAsk] = useState<null | 'start' | 'end'>(null)
  const [busy, setBusy] = useState(false)
  const [me, setMe] = useState<Me>({})
  const [menu, setMenu] = useState(false)
  const [account, setAccount] = useState(false)
  const airRef = useRef<HTMLButtonElement>(null)
  const noRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetch('/api/admin/me').then(r => r.ok ? r.json() : null).then(d => { if (d?.user) setMe({ name: d.user.name, avatar: d.user.avatar }) }).catch(() => {})
    fetch('/api/admin/fansly').then(r => r.ok ? r.json() : null).then(d => { if (d?.live) setIsLive(!!d.live.isLive) }).catch(() => {})
  }, [])

  useEffect(() => { if (ask) noRef.current?.focus() }, [ask])

  const closeMenu = useCallback(() => setMenu(false), [])
  useEffect(() => {
    if (!menu) return
    const down = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) closeMenu() }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') closeMenu() }
    document.addEventListener('mousedown', down)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key) }
  }, [menu, closeMenu])

  const cancel = () => { setAsk(null); airRef.current?.focus() }

  const confirm = async () => {
    const action = ask
    if (!action || busy) return
    setBusy(true)
    try {
      const res = await fetch('/api/admin/fansly', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }),
      })
      const d = await res.json().catch(() => null)
      if (!res.ok || !d) {
        toast(res.status === 403 ? 'only the owner can do that' : "that didn't work, try again")
      } else if (action === 'start') {
        setIsLive(!!d.live?.isLive)
        const n = (d.notifications ?? {}) as Record<string, { ok: boolean } | undefined>
        const ok = Object.keys(n).filter(k => n[k]?.ok)
        if (n.push?.ok && d.subscribers > 0) say(`you're live! i told ${d.subscribers} fans ♡`)
        else if (ok.length) say(`you're live! i told the fans on ${ok.join(' and ')} ♡`)
        else say("you're live! nobody was told, no channels are set up")
      } else {
        setIsLive(!!d.live?.isLive)
        say('stream ended. good show ♡')
      }
    } catch {
      toast("that didn't work, try again")
    } finally {
      setBusy(false)
      setAsk(null)
      airRef.current?.focus()
    }
  }

  const logout = async () => {
    await fetch('/api/admin/auth', { method: 'DELETE' }).catch(() => {})
    window.location.assign('/admin/login')
  }

  return (
    <div className="top">
      <div className="logo"><span className="full">reokiy · broadcast</span><span className="short">reokiy</span></div>
      <button ref={airRef} type="button" className="onair" aria-pressed={isLive} disabled={busy} onClick={() => setAsk(isLive ? 'end' : 'start')}>● ON AIR</button>
      {ask && (
        <div className="airask" role="group" aria-label="confirm" onKeyDown={e => { if (e.key === 'Escape') cancel() }}>
          <span className="q l">{ask === 'start' ? 'go live and tell the fans?' : 'end the stream?'}</span>
          <span className="q s">{ask === 'start' ? 'go live?' : 'end it?'}</span>
          <button type="button" className="yes" disabled={busy} onClick={confirm}>yes</button>
          <button type="button" className="no" ref={noRef} onClick={cancel}>no</button>
        </div>
      )}
      <div className="r" ref={menuRef}>
        <span className="kick status"><span className="led" /><span className="stxt">{STATUS_TEXT[status.mode]}</span></span>
        <button type="button" className="avbtn" aria-haspopup="menu" aria-expanded={menu} aria-label="account menu" onClick={() => setMenu(m => !m)}>
          {me.avatar
            // eslint-disable-next-line @next/next/no-img-element
            ? <img className="pfp" src={me.avatar} alt="" />
            : <span className="pfp">{(me.name || 'you').slice(0, 1)}</span>}
        </button>
        {menu && (
          <div className="menu" role="menu">
            <button type="button" role="menuitem" onClick={() => { setMenu(false); setAccount(true) }}>account</button>
            <button type="button" role="menuitem" onClick={logout}>log out</button>
          </div>
        )}
      </div>
      {account && <AccountModal onClose={() => setAccount(false)} onSaved={(p) => setMe((m) => ({ ...m, ...p }))} say={say} />}
    </div>
  )
}
