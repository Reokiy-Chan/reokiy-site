'use client'
import { useEffect, useRef, useState } from 'react'
import { RAFFLE_ENDS_IN_MS } from '../content/raffles'
import { backend, type RaffleView } from '../lib/backend'
import { mountRaffles, type RaffleData, type RaffleStage } from '../lib/sections/raffles'
import { useArrival } from '../lib/useArrival'
import { useMockupMode } from '../lib/useMockupMode'
import { useSectionIn } from '../lib/useSectionIn'
import { useUnpinned } from '../lib/useUnpinned'
import { markTrip, rememberedLine } from '../mascot/trip'
import MascotSlot from './MascotSlot'
import RafflePopup from './RafflePopup'
import { useRedeem } from './RedeemPopup'
import '../styles/sections/raffles.css'

const EMPTY: RaffleView = { id: '', prize: '', endsAt: '', entries: 0, winners: [] }
const pad = (n: number) => String(n).padStart(2, '0')
function left(endsAt: number | null): string {
  if (endsAt == null) return 'soon'
  const s = Math.max(0, Math.floor((endsAt - Date.now()) / 1000))
  return `${Math.floor(s / 86400)}d ${pad(Math.floor(s / 3600) % 24)}h ${pad(Math.floor(s / 60) % 60)}m ${pad(s % 60)}s`
}

/**
 * #raffles · the real draw + the warm-up show, on one plain stage with a single spotlight. Left: the real draw (backend
 * raffle, Discord popup, sealed jar). Right: a toy capsule machine that is only a show (no prize, never touches the draw).
 */
export default function Raffles() {
  const root = useRef<HTMLElement>(null)
  const slotEl = useRef<HTMLElement>(null)
  const stage = useRef<RaffleStage | null>(null)
  const unpinned = useUnpinned()
  const mockup = useMockupMode()
  const redeem = useRedeem()
  useSectionIn(root)
  useArrival('raffles', slotEl, { exitTo: 'right', exitPose: 'walkOff', line: () => rememberedLine('raffles') })

  // nothing is shown as running until the backend says so (no mock prize or winners on the real site)
  const [raffle, setRaffle] = useState<RaffleView>(EMPTY)
  const [none, setNone] = useState(true)
  const [endsAt, setEndsAt] = useState<number | null>(null)
  const [entries, setEntries] = useState(0)
  const [entered, setEntered] = useState(false)
  const [entryNumber, setEntryNumber] = useState<number | null>(null)
  const [popOpen, setPopOpen] = useState(false)
  const [origin, setOrigin] = useState<HTMLElement | null>(null)
  const [clock, setClock] = useState('soon')
  const lastWinner = useRef<string | null>(null)
  const raffleId = useRef('')

  const data: RaffleData = { none, prize: raffle.prize, endsAt, entries, winners: raffle.winners, joined: entered, entryNumber }
  const dataRef = useRef(data)
  dataRef.current = data

  // the active raffle (and whether this visitor already joined); refreshed every 30 s while the tab is visible
  const load = useRef<() => Promise<RaffleView | null>>(async () => null)
  load.current = async () => {
    const r = await backend.getActiveRaffle().catch(() => undefined)
    if (r === undefined) return null
    if (!r) {
      setNone(true)
      setRaffle(EMPTY)
      return null
    }
    setNone(false)
    setRaffle(r)
    setEntries((n) => (r.id === raffleId.current ? Math.max(n, r.entries) : r.entries))
    raffleId.current = r.id
    const t = Date.parse(r.endsAt)
    setEndsAt(Number.isNaN(t) ? Date.now() + RAFFLE_ENDS_IN_MS : t)
    return r
  }
  useEffect(() => {
    let live = true
    load.current().then((r) => {
      if (!live) return
      lastWinner.current = r?.winners[0]?.name ?? null
      if (!r) return
      backend.getRaffleSession().then((s) => {
        if (!live || !s.entered) return
        setEntered(true)
        setEntryNumber(s.entryNumber ?? null)
      }, () => {})
    })
    const id = setInterval(() => !document.hidden && load.current(), 30000)
    return () => {
      live = false
      clearInterval(id)
    }
  }, [])

  // the phone card's clock (the stage has its own)
  useEffect(() => {
    if (!unpinned) return
    const id = setInterval(() => setClock(none ? 'soon' : left(endsAt)), 1000)
    return () => clearInterval(id)
  }, [unpinned, none, endsAt])

  const openPop = (from: HTMLElement) => {
    setOrigin(from)
    setPopOpen(true)
  }
  const openRedeem = (code: string, from: HTMLElement) => redeem.open(from, code)

  // the stage: mounted once on wide screens, fed with every data change
  const hooks = useRef({ join: openPop, redeem: openRedeem, zero: () => {} })
  hooks.current.join = openPop
  hooks.current.redeem = openRedeem
  hooks.current.zero = () => {
    // the clock hit zero: the backend picks the winner; ask again until it shows up, then she plays the draw
    let tries = 0
    const ask = () => {
      load.current().then((r) => {
        const w = r?.winners[0]?.name ?? null
        if (w && w !== lastWinner.current) {
          lastWinner.current = w
          stage.current?.draw(w)
        } else if (++tries < 6) setTimeout(ask, 5000)
      })
    }
    setTimeout(ask, 3000)
  }
  useEffect(() => {
    const el = root.current
    if (!el || unpinned) return
    const w = window as unknown as { __rafflesDraw?: (n: string) => void }
    let s: RaffleStage | undefined
    const boot = () => {
      const st = mountRaffles(el, dataRef.current, {
        join: (b) => hooks.current.join(b),
        redeem: (c, b) => hooks.current.redeem(c, b),
        zero: () => hooks.current.zero(),
      })
      s = stage.current = st
      // dev only: play the winner ceremony without a live raffle, e.g. __rafflesDraw('someone')
      if (process.env.NODE_ENV !== 'production') w.__rafflesDraw = (n) => st.draw(n)
    }
    // six sections down: its set-up (300 ms with the layout it forces) waits for a quiet moment instead of holding the first paint
    const ric = window.requestIdleCallback as typeof window.requestIdleCallback | undefined
    const id = ric ? ric(boot, { timeout: 1500 }) : window.setTimeout(boot, 300)
    return () => {
      if (ric) cancelIdleCallback(id)
      else clearTimeout(id)
      s?.destroy()
      stage.current = null
      delete w.__rafflesDraw
    }
  }, [unpinned])
  useEffect(() => {
    stage.current?.set(data)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [none, raffle, endsAt, entries, entered, entryNumber])

  return (
    <section id="raffles" ref={root} aria-label="raffles: the real draw and the warm-up show">
      {!unpinned && (
        <div className="scene">
          <div className="floor" aria-hidden="true" />
          <div className="stage">
            <div className="shake">
              <div className="abs spot" aria-hidden="true" />

              <div className="abs head">
                <span className="kick">draw night</span>
                <h2 className="sh2 split" aria-label="raffles">
                  {[...'raffles'].map((ch, i) => (
                    <span className="ch" key={i} aria-hidden="true">
                      <i style={{ transitionDelay: `${i * 45}ms` }}>{ch}</i>
                    </span>
                  ))}
                </h2>
              </div>
              <div className="abs rcol" role="region" aria-label="the real draw">
                <span className="kick">{none ? 'the real draw' : 'the real draw is in'}</span>
                <div className="clock" role="timer" aria-live="off" />
                <p className="entries">{none ? 'nothing to join yet · watch discord ♡' : <><b>{entries}</b> entered · <span className="prize-l">{raffle.prize.toLowerCase()}</span></>}</p>
                <button type="button" className="join" />
                <div className="row">
                  <button type="button" className="code">got a code?</button>
                  <p className="last" />
                </div>
              </div>
              <div className="abs jarback" aria-hidden="true" />
              <div className="abs jarglass" aria-hidden="true" />
              <div className="abs jarcap" aria-hidden="true"><i className="lock" /></div>
              <div className="abs jarbase">sealed :3</div>

              <div className="abs mach">
                <div className="domeback" />
                <div className="base">
                  <p className="playk"><span className="kick">warm-up show</span><small></small></p>
                  <div className="energy" aria-hidden="true"><i /></div>
                  <div className="chute"><i className="flap" /></div>
                </div>
                <button type="button" className="crank" aria-label="turn the crank for a surprise :3)"><i className="hub" /><i className="arm"><b className="knob" /></i></button>
              </div>
              <canvas className="abs phys" aria-hidden="true" />
              <div className="abs dglass" aria-hidden="true" />
              <div className="abs lid" aria-hidden="true" />
              <div className="abs tray" />

              <MascotSlot id="rm" slotRef={slotEl} w={140} h={270} label={<>3D<br />mascot</>} shot="full" />
              {mockup && <div className="abs say" aria-hidden="true"><em>pose</em><span /></div>}
              <div className="abs tip" />
              <div className="abs toast" role="status" />
              <div className="abs dim" aria-hidden="true" />
            </div>
            <div className="fx" aria-hidden="true" />
          </div>
        </div>
      )}

      <div className="mob">
        <span className="kick">draw night</span>
        <h2>raffles</h2>
        <div className="card">
          <span className="kick">{none ? 'the real draw · next one soon' : `the real draw · ${raffle.prize.toLowerCase()}`}</span>
          <div className="clockm">{none ? 'soon ♡' : clock}</div>
          {!none && <p><b>{entries}</b> entered · only through the button</p>}
          <button type="button" className={entered ? 'join in' : 'join'} disabled={none} onClick={(e) => openPop(e.currentTarget)}>
            <span>{none ? 'no draw right now' : entered ? `you're in${entryNumber ? ` · entry #${entryNumber}` : ''}` : 'join the real draw'}</span>
          </button>
          <button type="button" className="code" onClick={(e) => openRedeem('', e.currentTarget)}>got a code?</button>
        </div>
        <div className="card play">
          <span className="kick">warm-up show · just for fun · not the draw · no prize</span>
          <p>the toy machine lives on the big screen. joining = the real draw. playing = just the show.</p>
        </div>
        <div className="card">
          <span className="kick">last winners</span>
          {raffle.winners.length ? raffle.winners.map((w) => <div className="row" key={`${w.name}-${w.month}`}><b>{w.name}</b><span>{w.prize.toLowerCase()} · {w.month}</span></div>) : <p>the first winner goes here ♡</p>}
        </div>
      </div>

      <RafflePopup
        open={popOpen}
        onClose={() => setPopOpen(false)}
        origin={origin}
        raffleId={raffle.id}
        prize={raffle.prize}
        endsAt={endsAt}
        entered={entered}
        entryNumber={entryNumber}
        onEntered={(n) => {
          setEntered(true)
          setEntryNumber(n)
          setEntries((e) => Math.max(e + 1, n))
          markTrip({ rafflEntered: true })
        }}
        onSession={(s) => {
          const me = s.user?.username.replace(/^@/, '').toLowerCase()
          if (me && raffle.winners.some((w) => w.name.replace(/^@/, '').toLowerCase() === me)) markTrip({ won: true })
        }}
      />
    </section>
  )
}
