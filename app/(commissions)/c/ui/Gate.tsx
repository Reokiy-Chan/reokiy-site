'use client'
// The gate: what you see instead of the configurator when you can't order right now.
// Closed or full (with the waitlist), banned, or already at your order limit.
import { useEffect, useState } from 'react'
import MascotSlot from '../../../(site)/components/MascotSlot'
import { setPose, say, type Pose } from './kit'
import type { GateInfo } from '../../../lib/commissions/queue'
import type { ClientInfo } from './cine2'
import './gate.css'

type View = 'closed' | 'full' | 'waiting' | 'banned' | 'limit'
const DISCORD = 'M20 4.5a17 17 0 0 0-4.3-1.3l-.5 1a16 16 0 0 0-4.4 0l-.5-1A17 17 0 0 0 6 4.5C3.3 8.6 2.5 12.6 2.9 16.5a17 17 0 0 0 5.2 2.6l1.1-1.8-1.7-.8.4-.3a12 12 0 0 0 10.2 0l.4.3-1.7.8 1.1 1.8a17 17 0 0 0 5.2-2.6c.5-4.5-.8-8.5-3.1-12zM9.3 14.1c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2zm5.4 0c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2z'
const day = (t: number) => new Date(t).toLocaleDateString('en', { month: 'short', day: 'numeric' }).toLowerCase()

export default function Gate({ info, client, onClose, quote, onQuote }: { info: GateInfo; client: ClientInfo | null; onClose: () => void; quote?: string | null; onQuote?: () => void }) {
  const [view, setView] = useState<View>(info.state === 'ok' ? 'closed' : info.state)
  const [place, setPlace] = useState(info.place ?? 0)
  const [waiting, setWaiting] = useState(info.waiting)
  const [flip, setFlip] = useState(false)
  const { slots } = info
  const COPY: Record<View, { sign: string; kick: string; big: string; text: string; pose: Pose; line: string }> = {
    closed: { sign: 'closed', kick: 'the shop is', big: 'closed', text: 'she’s taking a little break. join the waitlist and the bot dms you the moment it opens, before anyone else hears.', pose: 'leanSign', line: 'back soon ♡' },
    full: { sign: 'full', kick: 'every slot is', big: 'taken', text: `${slots.taken} ${slots.taken === 1 ? "order" : "orders"} in the works right now. the next slot frees up in about ${info.estimate} days. hop on the waitlist and you go first.`, pose: 'dozeCounter', line: 'so... many... orders' },
    waiting: { sign: 'full', kick: 'you’re on the', big: 'waitlist', text: 'the bot dms you when a slot opens. you keep your place for 48 hours, then it goes to the next person.', pose: 'staple', line: 'saved your spot ♡' },
    banned: { sign: 'closed', kick: 'orders are', big: 'paused', text: `your account can’t order ${info.until ? `until ${day(info.until)}` : 'right now'}. if you think that’s a mistake, write to her on discord.`, pose: 'readTag', line: 'hm.' },
    limit: { sign: 'busy', kick: 'one at a', big: 'time', text: 'you already have an order in the works. once it’s delivered you can start the next one.', pose: 'reachRow', line: 'yours is coming ♡' },
  }
  const s = COPY[view]
  useEffect(() => { setPose(s.pose); say(s.line) }, [s.pose, s.line])
  // the sign flips over when the state changes, like the real one being turned by hand
  const go = (n: View) => { setFlip(true); setTimeout(() => { setView(n); setFlip(false) }, 380) }
  const join = async () => {
    const r = await fetch('/api/c/waitlist', { method: 'POST' }).then((x) => (x.ok ? x.json() : null)).catch(() => null)
    if (!r) return
    setPlace(r.place); setWaiting((w) => w + (info.place === null ? 1 : 0)); go('waiting')
  }
  const leave = async () => {
    await fetch('/api/c/waitlist', { method: 'DELETE' }).catch(() => {})
    setWaiting((w) => Math.max(0, w - 1)); go(slots.taken >= slots.max ? 'full' : 'closed')
  }
  const people = `${waiting} ${waiting === 1 ? 'person' : 'people'} waiting`
  return (
    <div className="gateov" role="dialog" aria-label="the shop">
      <button className="x" onClick={onClose} aria-label="close">✕</button>
      <section className="gate" data-s={view}>
        <div className="gtext">
          <span className="kick">{s.kick}</span>
          <h1 className="sh2" key={s.big}>{s.big}</h1>
          <p key={s.text}>{s.text}</p>

          {(view === 'closed' || view === 'full') && (
            <>
              <div className="slots" aria-label={`${slots.taken} of ${slots.max} slots taken`}>
                {Array.from({ length: slots.max }, (_, i) => <i key={i} className={i < slots.taken ? 'on' : ''} style={{ '--i': i } as React.CSSProperties} />)}
                <small>{slots.taken} of {slots.max} slots · {people}</small>
              </div>
              {client ? (
                <button className="btnp dc" onClick={join}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={DISCORD} /></svg>join the waitlist</button>
              ) : (
                <a className="btnp dc" href="/api/auth/discord/login?returnTo=/c%3Forder"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={DISCORD} /></svg>sign in to join the waitlist</a>
              )}
              {info.open && quote && onQuote && <button className="ghostb" onClick={onQuote}>full for photos and video · {quote}s still take quotes →</button>}
              <a className="ghost" href="#order" onClick={onClose}>look around meanwhile ↓</a>
            </>
          )}
          {view === 'waiting' && (
            <div className="stub">
              <span className="punch" aria-hidden="true" />
              <div><span className="kick">your place</span><b>#{place}</b></div>
              <div><span className="kick">ahead of you</span><b>{Math.max(0, place - 1)}</b></div>
              <div><span className="kick">dms to</span><b className="sm">@{client?.name}</b></div>
              <button className="ghostb" onClick={leave}>leave the waitlist</button>
            </div>
          )}
          {view === 'waiting' && info.open && slots.taken >= slots.max && quote && onQuote && <button className="ghostb" onClick={onQuote}>{quote}s still take quotes meanwhile →</button>}
          {view === 'banned' && <a className="ghost" href="#discord">write to her on discord →</a>}
          {view === 'limit' && <a className="btnp" href="#your-order" onClick={(e) => { e.preventDefault(); onClose(); window.dispatchEvent(new Event('ck:order')) }}>{info.order ? `open #${String(info.order).padStart(4, '0')}` : 'open your order'} →</a>}
        </div>

        <div className="hang">
          <span className="cord l" aria-hidden="true" /><span className="cord r" aria-hidden="true" />
          <div className={`board ${flip ? 'turn' : ''}`}>
            <div className="face"><small>sorry, we&apos;re</small><b>{s.sign}</b><em>reokiy · commissions</em></div>
          </div>
          <MascotSlot id="cs-gate" w={260} h={380} shot="full" className="gm" overlay />
        </div>
      </section>
    </div>
  )
}
