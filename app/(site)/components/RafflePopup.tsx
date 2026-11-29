'use client'
import { markReturning } from '../lib/returning'
import { useEffect, useRef, useState } from 'react'
import { DEFAULT_RAFFLE, DISCORD_INVITE } from '../content/raffles'
import { backend, type RaffleSession } from '../lib/backend'
import { confetti, reducedMotion } from '../lib/motion'
import { useMockupMode } from '../lib/useMockupMode'
import Popup, { type PopupHandle } from './Popup'
import '../styles/sections/pRaffle.css'

interface Props {
  open: boolean
  onClose: () => void
  origin: HTMLElement | null
  raffleId: string
  prize: string
  endsAt: number | null
  entered: boolean
  entryNumber: number | null
  /** Called once the backend accepted the entry (count +1, machine turns). */
  onEntered: (entryNumber: number) => void
  /** Called with the logged-in visitor's session once the check passed. */
  onSession?: (session: RaffleSession) => void
}

const TXT_ERR: Record<string, string> = {
  ended: 'This raffle has already ended.',
  forbidden: 'You cannot enter this raffle with this account.',
  fail: 'Could not enter right now. Try again in a moment.',
}

function endsIn(endsAt: number | null): string {
  if (endsAt == null) return 'soon'
  const s = Math.floor((endsAt - Date.now()) / 1000)
  if (s <= 0) return 'ended'
  const d = Math.floor(s / 86400)
  const h = Math.floor(s / 3600) % 24
  const m = Math.floor(s / 60) % 60
  return d > 0 ? `in ${d} ${d === 1 ? 'day' : 'days'} ${h} h` : `in ${h} h ${m} min`
}

export default function RafflePopup({ open, onClose, origin, raffleId, prize, endsAt, entered, entryNumber, onEntered, onSession }: Props) {
  const pop = useRef<PopupHandle>(null)
  const capRef = useRef<HTMLDivElement>(null)
  const mockup = useMockupMode()
  const [simOut, setSimOut] = useState(false)
  const [session, setSession] = useState<RaffleSession | null>(null)
  const [num, setNum] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = useRef(0)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  // Every open / close invalidates an in-flight check.
  useEffect(() => {
    run.current++
    if (open) {
      setSimOut(false)
      setSession(null)
      setError('')
      setBusy(false)
    }
  }, [open])

  const check = async (forceOut: boolean) => {
    const id = ++run.current
    setError('')
    pop.current?.step('check')
    const s = await backend.getRaffleSession().catch(() => null)
    if (!alive.current || id !== run.current) return
    if (!s) {
      setError(TXT_ERR.fail)
      pop.current?.step('login')
      return
    }
    if (!s.user) {
      // Not logged in yet: off to Discord, which returns to the raffle section.
      try {
        markReturning()
        location.href = backend.discordLoginUrl(`${location.pathname}#raffles`)
      } catch {
        setError(TXT_ERR.fail)
        pop.current?.step('login')
      }
      return
    }
    setSession(s)
    onSession?.(s)
    if (s.entered) {
      setNum(s.entryNumber ?? null)
      pop.current?.step('already')
    } else pop.current?.step(forceOut || !s.inServer ? 'out' : 'confirm')
  }

  const enter = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    let res
    try {
      res = await backend.enterRaffle(raffleId)
    } catch {
      res = null
    }
    if (!alive.current) return
    setBusy(false)
    if (!res) return setError(TXT_ERR.fail)
    if (!res.ok) {
      if (res.error === 'already_entered') pop.current?.step('already')
      else if (res.error === 'not_in_server') pop.current?.step('out')
      else if (res.error === 'unauthenticated') pop.current?.step('login')
      else setError(TXT_ERR[res.error] ?? TXT_ERR.fail)
      return
    }
    setNum(res.entryNumber)
    pop.current?.step('done')
    const calm = reducedMotion()
    const kids = capRef.current ? Array.from(capRef.current.children) : []
    kids.forEach((k) => k.getAnimations().forEach((a) => a.cancel()))
    if (kids.length === 2 && !calm) {
      const [t, b] = kids
      const o = { duration: 700, delay: 350, fill: 'forwards' as FillMode, easing: 'cubic-bezier(.3,1.5,.6,1)' }
      t.animate([{ transform: 'none' }, { transform: 'translate(-30px,-50px) rotate(-40deg)' }], o)
      b.animate([{ transform: 'none' }, { transform: 'translate(20px,18px) rotate(14deg)' }], o)
    }
    const dlg = capRef.current?.closest('dialog')
    if (dlg && !calm) {
      const r = dlg.getBoundingClientRect()
      setTimeout(() => alive.current && confetti(dlg, r.width / 2, 110), 450)
    }
    onEntered(res.entryNumber)
  }

  const user = session?.user
  const shown = num ?? entryNumber

  return (
    <Popup id="pRaffle" ref={pop} open={open} onClose={onClose} origin={origin} initialStep={entered ? 'already' : 'login'}>
      <div className="pst" data-s="login">
        <span className="kick">enter the raffle</span>
        <h3>{prize}</h3>
        <p>Log in with Discord so I know it’s really you. One entry per account, and you need to be in the server.</p>
        <button className="dbtn" id="pLogin" type="button" onClick={() => void check(simOut)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20.3 4.4a19.8 19.8 0 0 0-4.9-1.5l-.6 1.3a18.3 18.3 0 0 0-5.5 0l-.6-1.3a19.7 19.7 0 0 0-4.9 1.5C.5 9-.3 13.6.1 18.1a19.9 19.9 0 0 0 6 3l1.2-2a13 13 0 0 1-1.9-.9l.4-.3c3.9 1.8 8.2 1.8 12.1 0l.4.3-1.9.9 1.2 2a19.8 19.8 0 0 0 6-3c.5-5.2-.8-9.7-3.5-13.7zM8 15.3c-1.2 0-2.2-1.1-2.2-2.4S6.8 10.5 8 10.5s2.2 1.1 2.2 2.4-1 2.4-2.2 2.4zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4z" />
          </svg>
          log in with Discord
        </button>
        <small className="fine">I only read your username, avatar and whether you’re in the server.</small>
        {error && (
          <small className="fine" role="alert">
            {error}
          </small>
        )}
        {mockup && (
          <label className="sim">
            <input type="checkbox" id="simOut" checked={simOut} onChange={(e) => setSimOut(e.target.checked)} /> mockup: simulate “not in the server”
          </label>
        )}
      </div>
      <div className="pst" data-s="check">
        <span className="pspin" />
        <h3>Checking the server…</h3>
        <p>Looking for you in the guest list.</p>
      </div>
      <div className="pst" data-s="out">
        <span className="kick">almost</span>
        <h3>You’re not in the server yet</h3>
        <p>Join first, then come back and press check again. She’s holding your spot (for a bit).</p>
        <div className="row2">
          <a className="dbtn" href={DISCORD_INVITE} target="_blank" rel="noopener noreferrer">
            join the server ↗
          </a>
          <button
            className="gbtn"
            id="pRecheck"
            type="button"
            onClick={() => {
              setSimOut(false)
              void check(false)
            }}
          >
            I joined, check again
          </button>
        </div>
      </div>
      <div className="pst" data-s="confirm">
        <div className="who2">
          <i className="av" style={user?.avatarUrl ? { backgroundImage: `url(${JSON.stringify(user.avatarUrl)})` } : undefined} />
          <span>
            <b>@{user?.username ?? 'you'}</b>
            <small>in the server ✓</small>
          </span>
          <button className="lnk" type="button" data-go="login">
            not you?
          </button>
        </div>
        <h3>Ready to drop your capsule?</h3>
        <ul className="facts">
          <li>
            <b>Prize</b> {prize === DEFAULT_RAFFLE.prize ? 'custom photo set + Discord role' : prize.charAt(0).toLowerCase() + prize.slice(1)}
          </li>
          <li>
            <b>Ends</b> {endsIn(endsAt)}
          </li>
          <li>
            <b>Winner</b> picked by hand, announced here and on Discord
          </li>
        </ul>
        {error && (
          <small className="fine" role="alert">
            {error}
          </small>
        )}
        <button className="btnp big" id="pEnter" type="button" disabled={busy} onClick={() => void enter()}>
          enter the raffle ♡
        </button>
      </div>
      <div className="pst" data-s="done">
        <div className="cap2" id="pCap" ref={capRef}>
          <i />
          <i />
        </div>
        <h3>You’re in! ♡</h3>
        <p>
          Entry <b id="pNum">#{shown ?? ''}</b>. Good luck. If you win she’ll DM you on Discord.
        </p>
        <button className="gbtn" type="button" data-close>
          back to the machine
        </button>
      </div>
      <div className="pst" data-s="already">
        <h3>You’re already in ♡</h3>
        <p>
          One entry per account. Entry <b>#{shown ?? ''}</b>, see you at the draw.
        </p>
        <button className="gbtn" type="button" data-close>
          ok
        </button>
      </div>
    </Popup>
  )
}
