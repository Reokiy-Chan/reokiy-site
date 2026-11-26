'use client'
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from 'react'
import { DEFAULT_RAFFLE, RAFFLE_ENDS_IN_MS, RAFFLE_IDLE_CAPTION, WINNER_COLORS } from '../content/raffles'
import { backend, type RaffleView } from '../lib/backend'
import CapsuleMachine, { type MachineHandle } from './CapsuleMachine'
import MascotSlot from './MascotSlot'
import RafflePopup from './RafflePopup'
import { useRedeem, type RedeemHooks } from './RedeemPopup'
import { anim, reducedMotion, wait } from '../lib/motion'
import { useArrival } from '../lib/useArrival'
import { hush, say } from '../mascot/bubble'
import { getPose, setPose } from '../mascot/director'
import { isHolder, mascotOn, onMascotOn } from '../mascot/presence'
import { markTrip, rememberedLine } from '../mascot/trip'
import { pickVariant } from '../mascot/variant'
import '../styles/sections/raffles.css'

const pad = (n: number) => String(n).padStart(2, '0')

/** [days, hours, min, sec] left until `endsAt`. */
function left(endsAt: number): number[] {
  const s = Math.max(0, Math.floor((endsAt - Date.now()) / 1000))
  return [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60]
}

/** Her bubble stays hidden behind a modal popup, so her acts wait until the visitor closes it. */
async function dialogClosed(live: () => boolean): Promise<boolean> {
  for (let i = 0; i < 200 && live(); i++) {
    if (!document.querySelector('dialog[open]')) return true
    await wait(150)
  }
  return false
}

export default function Raffles() {
  const root = useRef<HTMLElement>(null)
  const head = useRef<HTMLHeadingElement>(null)
  const machine = useRef<MachineHandle>(null)
  const slotEl = useRef<HTMLElement>(null)
  const { here, cancel } = useArrival('raffles', slotEl, { exitTo: 'right', exitPose: 'rollAway', line: () => rememberedLine('raffles') })
  const redeem = useRedeem()
  const [v, setV] = useState<number | null>(null)
  const [on, setOn] = useState(false)
  const acting = useRef(0)
  const flying = useRef<HTMLElement | null>(null)
  const alive = useRef(true)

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
    setV(pickVariant('raffle', 3))
    setOn(mascotOn())
    return onMascotOn(setOn)
  }, [])

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  // When she leaves mid-act: drop the pose, the bubble, a capsule in flight, and the chute spot.
  useEffect(() => {
    if (!cancel) return
    slotEl.current?.removeAttribute('data-chute')
    const stop = () => {
      acting.current++
      flying.current?.remove()
      flying.current = null
      if (!isHolder('raffles')) return
      setPose('idle')
      hush()
    }
    cancel.addEventListener('abort', stop)
    return () => cancel.removeEventListener('abort', stop)
  }, [cancel])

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

  const acts = () => here && !!cancel && mascotOn() && !reducedMotion() && matchMedia('(min-width:768px)').matches
  const actsRef = useRef(acts)
  actsRef.current = acts
  const sigRef = useRef(cancel)
  sigRef.current = cancel

  // She checks the code with a magnifier, then reacts.
  const hooks: RedeemHooks = {
    onCheck: () => {
      if (!actsRef.current()) return
      acting.current++
      setPose('magnifier')
    },
    onAbort: () => {
      if (isHolder('raffles') && getPose() === 'magnifier') setPose('idle')
    },
    onResult: (ok) => {
      const sig = sigRef.current
      if (!actsRef.current() || !sig) return
      const my = acting.current
      dialogClosed(() => !sig.aborted && alive.current && acting.current === my).then((shut) => {
        if (shut) say(ok ? 'yay ♡' : 'nope…')
      })
      wait(1200).then(() => !sig.aborted && alive.current && getPose() === 'magnifier' && setPose('idle'))
    },
  }
  const openRedeem = (from: HTMLElement) => redeem.open(from, code.trim(), hooks)

  /** She turns the crank, catches the capsule and opens it: the number comes out of it. */
  const runMachine = async (n: number, sig: AbortSignal) => {
    const my = ++acting.current
    const ok = () => !sig.aborted && alive.current && acting.current === my
    const el = slotEl.current
    // The machine cranks right away, whatever she is doing; only her pose and her say wait for the popup to close.
    const crank = machine.current?.crank(n)
    if (!el || !crank) return
    const st = { landed: false, got: null as HTMLElement | null }
    void crank.then((c) => {
      st.landed = true
      st.got = c
    })
    if (!(await dialogClosed(ok))) return
    if (st.landed) {
      // the capsule already came and went while the popup was up: she only opens the number
      if (!st.got) return
      setPose('openCapsule')
      say(`#${n} ♡`)
      await wait(1800)
      if (ok() && getPose() === 'openCapsule') setPose('idle')
      return
    }
    let move: Promise<void> = Promise.resolve()
    if (v === 1) {
      setPose('digDome')
      // inside the dome she digs, then slides down to the chute
      move = (async () => {
        await wait(900)
        if (!ok() || el.hasAttribute('data-chute')) return
        const a = el.getBoundingClientRect()
        el.setAttribute('data-chute', '')
        const b = el.getBoundingClientRect()
        await anim(el, [{ translate: `${a.left - b.left}px ${a.top - b.top}px` }, { translate: '0 0' }], { duration: 700, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'none' }).catch(() => {})
      })()
    } else setPose(v === 2 ? 'kickCrank' : 'crank')
    const o = await crank
    if (!o) {
      if (ok()) setPose('idle')
      return
    }
    o.dataset.keep = ''
    flying.current = o
    await move
    if (!ok()) return o.remove()
    setPose('catchCapsule')
    const a = o.getBoundingClientRect()
    const s = el.getBoundingClientRect()
    const dx = s.left + s.width / 2 - (a.left + a.width / 2)
    const dy = s.top + s.height * 0.55 - (a.top + a.height / 2)
    await anim(o, [{ translate: '0 0', scale: '1' }, { translate: `${dx}px ${dy}px`, scale: '.6' }], { duration: 450, easing: 'ease-in-out' }).catch(() => {})
    o.remove()
    if (flying.current === o) flying.current = null
    if (!ok()) return
    setPose('openCapsule')
    say(`#${n} ♡`)
    await wait(1800)
    if (ok() && getPose() === 'openCapsule') setPose('idle')
  }

  return (
    <section id="raffles" ref={root} data-v={v ?? undefined} data-on={on ? '' : undefined}>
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
          {!none && (
            <>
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
            </>
          )}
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
      <MascotSlot id="rm" slotRef={slotEl} w={240} h={470} label={<>3D mascot<br />hugging the machine</>} caption={cap} />
      <div className="winners">
        <span className="lbl">past winners</span>
        {raffle.winners.slice(0, 4).map((w, i) => (
          <span
            className="wcap"
            key={`${w.name}-${w.month}`}
            onMouseEnter={() => actsRef.current() && getPose() === 'idle' && setPose('reachRow')}
            onMouseLeave={() => getPose() === 'reachRow' && setPose('idle')}
            style={{ '--cc': WINNER_COLORS[i % WINNER_COLORS.length] } as CSSProperties}>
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
          markTrip({ rafflEntered: true })
          if (cancel && acts()) void runMachine(n, cancel)
          else void machine.current?.crank(n)
        }}
        onSession={(s) => {
          const me = s.user?.username.replace(/^@/, '').toLowerCase()
          if (me && raffle.winners.some((w) => w.name.replace(/^@/, '').toLowerCase() === me)) markTrip({ won: true })
        }}
      />
    </section>
  )
}
