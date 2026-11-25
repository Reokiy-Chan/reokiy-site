'use client'
// The gate: what you see instead of the configurator when you can't order right now.
// Closed or full (with the waitlist), banned, or already at your order limit.
import { useEffect, useState } from 'react'
import MascotSlot from '../../../../(site)/components/MascotSlot'
import { Shell, setPose, say, type Pose } from '../kit'
import './gate.css'

type State = 'closed' | 'full' | 'waiting' | 'banned' | 'limit'
const STATES: { k: State; sign: string; back: string; kick: string; big: string; text: string; pose: Pose; line: string }[] = [
  { k: 'closed', sign: 'closed', back: 'open', kick: 'the shop is', big: 'closed', text: 'she’s taking a little break. join the waitlist and the bot dms you the moment it opens, before anyone else hears.', pose: 'leanSign', line: 'back soon ♡' },
  { k: 'full', sign: 'full', back: 'open', kick: 'every slot is', big: 'taken', text: 'five orders in the works right now. the next slot frees up in about 9 days. hop on the waitlist and you go first.', pose: 'dozeCounter', line: 'so... many... orders' },
  { k: 'waiting', sign: 'full', back: 'open', kick: 'you’re on the', big: 'waitlist', text: 'the bot dms you when a slot opens. you keep your place for 48 hours, then it goes to the next person.', pose: 'staple', line: 'saved your spot ♡' },
  { k: 'banned', sign: 'closed', back: 'open', kick: 'orders are', big: 'paused', text: 'your account can’t order until jan 12. if you think that’s a mistake, write to her on discord.', pose: 'readTag', line: 'hm.' },
  { k: 'limit', sign: 'busy', back: 'open', kick: 'one at a', big: 'time', text: 'you already have an order in the works. once it’s delivered you can start the next one.', pose: 'reachRow', line: 'yours is coming ♡' },
]
const SLOTS = 5

export default function Gate() {
  const [k, setK] = useState(0)
  const [flip, setFlip] = useState(false)
  const s = STATES[k]
  useEffect(() => { setPose(s.pose); say(s.line) }, [s])
  // the sign flips over when the state changes, like the real one being turned by hand
  const go = (n: number) => { setFlip(true); setTimeout(() => { setK(n); setFlip(false) }, 380) }
  return (
    <Shell name="gate">
      <section className="gate" data-s={s.k}>
        <div className="gtext">
          <span className="kick">{s.kick}</span>
          <h1 className="sh2" key={s.big}>{s.big}</h1>
          <p key={s.text}>{s.text}</p>

          {(s.k === 'closed' || s.k === 'full') && (
            <>
              <div className="slots" aria-label={`${s.k === 'full' ? SLOTS : 0} of ${SLOTS} slots taken`}>
                {Array.from({ length: SLOTS }, (_, i) => <i key={i} className={s.k === 'full' ? 'on' : ''} style={{ '--i': i } as React.CSSProperties} />)}
                <small>{s.k === 'full' ? `${SLOTS} of ${SLOTS} slots · 12 people waiting` : 'opens again dec 2 · 12 people waiting'}</small>
              </div>
              <button className="btnp dc" onClick={() => go(2)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 4.5a17 17 0 0 0-4.3-1.3l-.5 1a16 16 0 0 0-4.4 0l-.5-1A17 17 0 0 0 6 4.5C3.3 8.6 2.5 12.6 2.9 16.5a17 17 0 0 0 5.2 2.6l1.1-1.8-1.7-.8.4-.3a12 12 0 0 0 10.2 0l.4.3-1.7.8 1.1 1.8a17 17 0 0 0 5.2-2.6c.5-4.5-.8-8.5-3.1-12zM9.3 14.1c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2zm5.4 0c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2z" /></svg>
                join the waitlist
              </button>
              <a className="ghost" href="#products">look around meanwhile ↓</a>
            </>
          )}
          {s.k === 'waiting' && (
            <div className="stub">
              <span className="punch" aria-hidden="true" />
              <div><span className="kick">your place</span><b>#13</b></div>
              <div><span className="kick">ahead of you</span><b>12</b></div>
              <div><span className="kick">dms to</span><b className="sm">@mochi.vr</b></div>
              <button className="ghostb" onClick={() => go(1)}>leave the waitlist</button>
            </div>
          )}
          {s.k === 'banned' && <a className="ghost" href="#discord">write to her on discord →</a>}
          {s.k === 'limit' && <a className="btnp" href="/lab/commissions/studio?order">open #0043 →</a>}
        </div>

        <div className="hang">
          <span className="cord l" aria-hidden="true" /><span className="cord r" aria-hidden="true" />
          <div className={`board ${flip ? 'turn' : ''}`}>
            <div className="face"><small>sorry, we&apos;re</small><b>{s.sign}</b><em>reokiy · commissions</em></div>
          </div>
          <MascotSlot id="cs-gate" w={260} h={380} shot="full" className="gm" />
        </div>
      </section>

      <div className="gsim">
        <span>mockup · state</span>
        {STATES.map((x, n) => <button key={x.k} className={n === k ? 'on' : ''} onClick={() => go(n)}>{x.k}</button>)}
      </div>
    </Shell>
  )
}
