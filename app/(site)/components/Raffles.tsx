'use client'
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from 'react'
import { DEFAULT_RAFFLE, RAFFLE_ENDS_IN_MS, RAFFLE_IDLE_CAPTION, WINNER_COLORS } from '../content/raffles'
import { backend, type RaffleView } from '../lib/backend'
import CapsuleMachine, { type MachineHandle } from './CapsuleMachine'
import MascotSlot from './MascotSlot'
import RafflePopup from './RafflePopup'
import { useRedeem } from './RedeemPopup'
import { useArrival } from '../lib/useArrival'
import { rememberedLine } from '../mascot/trip'
import '../styles/sections/raffles.css'

const pad = (n: number) => String(n).padStart(2, '0')

/** [days, hours, min, sec] left until `endsAt`. */
function left(endsAt: number): number[] {
  const s = Math.max(0, Math.floor((endsAt - Date.now()) / 1000))
  return [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60]
}

export default function Raffles() {
  const root = useRef<HTMLElement>(null)
  const head = useRef<HTMLHeadingElement>(null)
  const machine = useRef<MachineHandle>(null)
  const slotEl = useRef<HTMLElement>(null)
  useArrival('raffles', slotEl, { line: () => rememberedLine('raffles') })
  const redeem = useRedeem()

  const [split, setSplit] = useState(false)
  const [raffle, setRaffle] = useState<RaffleView>(DEFAULT_RAFFLE)
  const [none, setNone] = useState(false)
  // Until the backend answers the countdown shows the mockup's 02:14:33:08.
  const [endsAt, setEndsAt] = useState<number | null>(null)
  const [time, setTime] = useState([2, 14, 33, 8])
  const [entries, setEntries] = useState(DEFAULT_RAFFLE.entries)
  const [entered, setEntered] = useState(false)
  const [entryNumber, setEntryNumber] = useState<number | null>(null)
  const [cap, setCap] = useState(RAFFLE_IDLE_CAPTION)
  const [code, setCode] = useState('')
  const [popOpen, setPopOpen] = useState(false)
  const [origin, setOrigin] = useState<HTMLElement | null>(null)

  useEffect(() => {
    let live = true
    backend
      .getActiveRaffle()
      .then((r) => {
        if (!live) return
        if (!r) {
          setNone(true)
          return
        }
        setRaffle(r)
        setEntries(r.entries)
        const t = Date.parse(r.endsAt)
        setEndsAt(Number.isNaN(t) ? Date.now() + RAFFLE_ENDS_IN_MS : t)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [])

  // Counts down to endsAt; before the backend answers it runs from the mockup's 02:14:33:08.
  const fallbackEnd = useRef(0)
  useEffect(() => {
    if (!fallbackEnd.current) fallbackEnd.current = Date.now() + RAFFLE_ENDS_IN_MS
    const end = endsAt ?? fallbackEnd.current
    const id = setInterval(() => setTime(left(end)), 1000)
    return () => clearInterval(id)
  }, [endsAt])

  useEffect(() => {
    const el = head.current
    if (!el) return
    const io = new IntersectionObserver((es) => es.forEach((x) => x.isIntersecting && setSplit(true)), { threshold: 0.3 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const openPop = (e: MouseEvent<HTMLElement>) => {
    setOrigin(e.currentTarget)
    setPopOpen(true)
  }

  const openRedeem = (from: HTMLElement) => redeem.open(from, code.trim())

  return (
    <section id="raffles" ref={root}>
      <div className="head">
        <span className="kick">free stuff, lucky you</span>
        <h2 className={split ? 'sh2 split in' : 'sh2 split'} ref={head} aria-label="raffles">
          {[...'raffles'].map((ch, i) => (
            <span className="ch" key={i} aria-hidden="true">
              <i style={{ transitionDelay: `${i * 45}ms` }}>{ch}</i>
            </span>
          ))}
        </h2>
        <div className="prize glass">
          <span className="kick">{none ? 'next one soon' : 'now running'}</span>
          <h4 aria-level={3}>{none ? 'Nothing running right now' : raffle.prize}</h4>
          <div className="cd" id="cd">
            {[['days', 0], ['hours', 1], ['min', 2], ['sec', 3]].map(([label, i]) => (
              <span key={label}>
                <b>{pad(time[i as number])}</b>
                <small>{label}</small>
              </span>
            ))}
          </div>
          <div className="row">
            <button className="btnp" id="enter" type="button" disabled={none} onClick={openPop}>
              enter the raffle →
            </button>
            <span className="ents">
              <b id="ents">{entries}</b> entries
            </span>
          </div>
          <div className="row">
            <span className="redeem">
              <input
                placeholder="got a code?"
                aria-label="Redeem code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
                  if (e.key === 'Enter') openRedeem(e.currentTarget)
                }}
              />
              <button type="button" onClick={(e) => openRedeem(e.currentTarget)}>
                redeem
              </button>
            </span>
            <span className="hint">Discord login, one entry per person.</span>
          </div>
        </div>
      </div>
      <CapsuleMachine
        ref={machine}
        host={root}
        entries={entries}
        onEntries={setEntries}
        onCaption={setCap}
      />
      <MascotSlot id="rm" slotRef={slotEl} w={190} h={370} label={<>3D mascot<br />hugging the machine</>} caption={cap} />
      <div className="winners">
        <span className="lbl">past winners</span>
        {raffle.winners.slice(0, 4).map((w, i) => (
          <span className="wcap" key={`${w.name}-${w.month}`} style={{ '--cc': WINNER_COLORS[i % WINNER_COLORS.length] } as CSSProperties}>
            <span>
              {w.name} · {w.prize} · {w.month}
            </span>
          </span>
        ))}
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
          setEntries(n)
          void machine.current?.crank(n)
        }}
      />
    </section>
  )
}
