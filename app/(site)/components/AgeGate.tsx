'use client'
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { reducedMotion } from '../lib/motion'
import { AGE_TTL, ageFresh } from '../lib/age'
import { getLoad, onLoad } from '../mascot/progress'
import { setPose } from '../mascot/director'
import { pickVariant } from '../mascot/variant'
import MascotSlot from './MascotSlot'
import '../styles/sections/gate.css'

const BACK = 'cubic-bezier(.34,1.56,.64,1)'
/** where the glass slot starts per act variant (knock, press, wave-peek: a double-width slot slid in from the right edge) */
const GLASS_FROM = ['scale(.35) translateY(30%)', 'scale(.35) translateY(30%)', 'translateX(35%)']
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/** True when the gate may be skipped: no ?gate, and the rk-age timestamp (or the rk_age cookie) is under 30 minutes old. */
export function ageRemembered(): boolean {
  if (location.search.includes('gate')) return false
  try {
    const t = +(localStorage.getItem('rk-age') ?? 0)
    if (t) return ageFresh(t) // the timestamp is the authority; an old one means ask again even if the cookie lingers
  } catch {}
  try {
    return document.cookie.split('; ').includes('rk_age=1')
  } catch {
    return false
  }
}

export function setAgeCookie() {
  let left = AGE_TTL
  try { const t = +(localStorage.getItem('rk-age') ?? 0); if (t) left = Math.max(1, AGE_TTL - (Date.now() - t)) } catch {} // restoring: keep the original expiry
  try { document.cookie = 'rk_age=1; max-age=' + Math.ceil(left / 1000) + '; path=/; SameSite=Lax' + (process.env.NODE_ENV === 'production' ? '; Domain=.reokiy.com' : '') } catch {}
}

function remember() {
  try { localStorage.setItem('rk-age', String(Date.now())) } catch {}
  setAgeCookie()
}

export default function AgeGate({ onPass }: { onPass: () => void }) {
  const gate = useRef<HTMLDivElement>(null)
  const sign = useRef<HTMLDivElement>(null)
  const mascot = useRef<HTMLDivElement>(null)
  const [out, setOut] = useState(false)
  const [denied, setDenied] = useState(false)
  const [gone, setGone] = useState(false)
  const [glass, setGlass] = useState(false)
  const [cue, setCue] = useState(false)
  const [hurry, setHurry] = useState(false)
  const [smudges, setSmudges] = useState<number[]>([])
  const gv = useRef(0) // glass act variant: 0 knock, 1 press, 2 wave-peek
  const alive = useRef(true)
  const used = useRef(false)
  const launched = useRef(false)
  const yesBtn = useRef<HTMLButtonElement>(null)
  const launchBtn = useRef<HTMLButtonElement>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const anims = useRef<Animation[]>([])
  const idle = useRef<ReturnType<typeof setInterval>>(undefined)
  // with 3D coming, the slot stays out of sight until the model is ready
  const hidden0 = useRef(!getLoad().reduced && getLoad().state !== 'off')
  // the sign waits for her too (so they arrive together); 6 s cap so a slow model never hides the question
  const [signIn, setSignIn] = useState(!hidden0.current)
  const samples = useRef<{ t: number; x: number; y: number }[]>([])
  const down = useRef<{ x: number; y: number; id: number } | null>(null)
  const onPassRef = useRef(onPass)
  onPassRef.current = onPass

  /** WAAPI that unmount can cancel; resolves true when it ran to the end. */
  const play = (el: Element, kf: Keyframe[], o: KeyframeAnimationOptions) => {
    const a = el.animate(kf, { fill: 'forwards', ...o })
    anims.current.push(a)
    return a.finished.then(() => true, () => false)
  }
  const later = (f: () => void, ms: number) => timers.current.push(setTimeout(f, ms))

  const pass = () => {
    if (!alive.current) return
    setOut(true)
    onPassRef.current()
    later(() => setGone(true), 1100)
  }

  // sign holder: rises once the model is ready, then the impatience loop after 8 s with no answer
  useEffect(() => {
    alive.current = true
    later(() => setSignIn(true), 6000)
    const gm = document.getElementById('gm')
    let settled = false
    const hop = () => {
      if (mascot.current) play(mascot.current, [{ transform: 'none' }, { transform: 'translateY(-26px) scale(.96,1.04)' }, { transform: 'none' }], { duration: 420, easing: BACK })
    }
    const check = (l: ReturnType<typeof getLoad>) => {
      if (used.current || settled || !gm) return
      if (l.state === 'off' || l.reduced) {
        settled = true
        gm.style.opacity = ''
        setSignIn(true)
      } else if (l.state === 'ready') {
        settled = true
        setSignIn(true)
        play(gm, [{ transform: 'translateY(110%)' }, { transform: 'none' }], { duration: 700, easing: BACK })
        gm.style.opacity = '1'
        setPose(pickVariant('gate', 2) ? 'leanSign' : 'holdSign')
        later(() => {
          if (used.current) return
          if (!matchMedia("(min-width:768px)").matches) return
          setHurry(true)
          hop()
          idle.current = setInterval(hop, 4000)
        }, 8000)
      }
    }
    const stop = onLoad(check)
    check(getLoad())
    return () => {
      alive.current = false
      stop()
      timers.current.forEach(clearTimeout)
      clearInterval(idle.current)
      anims.current.forEach((a) => a.cancel())
    }
  }, [])

  useEffect(() => {
    if (signIn) yesBtn.current?.focus({ preventScroll: true })
  }, [signIn])

  const launch = (vx = 0, vy = -1, instant = false) => {
    if (launched.current || !alive.current) return
    launched.current = true
    setCue(false)
    setPose("flail")
    setSmudges([])
    ;(document.activeElement as HTMLElement | null)?.blur?.()
    const g = document.getElementById('gglass')
    if (instant || !g) return pass()
    const dir = Math.sign(vx) || 1
    const x = Math.max(-2, Math.min(2, vx)) * 400
    play(g, [{ transform: 'none' }, { transform: `translate(${x}px, -140vh) rotate(${dir * 540}deg) scale(.6)` }], { duration: 700, easing: 'cubic-bezier(.3,-0.3,.7,.4)' }).then((ok) => ok && pass())
  }

  // the fourth-wall act: she leans into the glass (knocks, presses her palms, or waves in from the side), then waits to be flicked
  useEffect(() => {
    if (!glass) return
    let live = true
    const g = document.getElementById('gglass')!
    const v = (gv.current = pickVariant('glass', 3))
    // no auto-launch (owner's call): she waits until the visitor flicks her or presses "launch her"
    ;(async () => {
      setPose('leanIn')
      for (let i = 0; i < 50 && live && !g.classList.contains('has-3d'); i++) await sleep(20) // let the canvas swap to the glass framing
      if (!live) return
      if (v === 2) {
        await play(g, [{ transform: GLASS_FROM[2] }, { transform: 'translateX(15%)' }], { duration: 600, easing: BACK })
        if (!live || launched.current) return
        setPose('waveGlass')
        await sleep(2000)
        if (!live || launched.current) return
        setPose('leanIn')
        await play(g, [{ transform: 'translateX(15%)' }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.45,0,.2,1)' })
        if (!live || launched.current) return
        setCue(true)
        return
      }
      await play(g, [{ transform: GLASS_FROM[v] }, { transform: 'none' }], { duration: 650, easing: BACK })
      if (!live || launched.current) return
      await sleep(150)
      if (v === 1) {
        setPose('pressGlass')
        await sleep(700)
        if (!live || launched.current) return
        setSmudges([0, 1])
        await sleep(1500)
        if (!live || launched.current) return
        setCue(true) // stays pressed to the glass while the cue shows
        return
      }
      setPose('tapGlass')
      for (let i = 0; i < 2; i++) {
        await sleep(i ? 190 : 60)
        if (!live || launched.current) return
        if (gate.current) play(gate.current, [{ transform: 'none' }, { transform: 'translate(-6px,3px)' }, { transform: 'translate(5px,-3px)' }, { transform: 'none' }], { duration: 120 })
        setSmudges((s) => [...s, i])
      }
      await sleep(200)
      if (!live || launched.current) return
      setPose('leanIn')
      setCue(true)
    })()
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [glass])

  useEffect(() => {
    if (cue) launchBtn.current?.focus({ preventScroll: true })
  }, [cue])

  const yes = async () => {
    if (used.current) return
    used.current = true
    remember()
    clearInterval(idle.current)
    setHurry(false)
    const l = getLoad()
    const three = l.state === 'ready' && !l.reduced && !reducedMotion()
    if (!reducedMotion()) {
      await play(sign.current!, [{ transform: 'none' }, { transform: 'translate(60vw,-60vh) rotate(160deg)' }], { duration: 700, easing: 'cubic-bezier(.5,-0.4,.7,.6)' })
      if (!alive.current) return
      if (three) {
        if (getLoad().state !== 'ready') return pass()
        yesBtn.current?.blur()
        setGlass(true) // the gm slot hides in the same render
        return
      }
      await play(
        mascot.current!,
        [{ transform: 'none' }, { transform: 'scale(1.15,.85)' }, { transform: 'translateY(-30px) scale(.9,1.1)' }, { transform: 'none' }],
        { duration: 500, easing: BACK },
      )
      if (!alive.current) return
    }
    pass()
  }

  const no = () => {
    used.current = true
    setDenied(true)
    setHurry(false)
    clearInterval(idle.current)
    later(() => (location.href = 'https://www.google.com'), 1600)
  }

  // flick: the last 120 ms of the drag decide the throw
  const pd = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !e.isPrimary) return
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch {}
    down.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
    samples.current = [{ t: e.timeStamp, x: e.clientX, y: e.clientY }]
  }
  const pm = (e: RPointerEvent<HTMLDivElement>) => {
    if (!down.current || e.pointerId !== down.current.id) return
    const s = samples.current
    s.push({ t: e.timeStamp, x: e.clientX, y: e.clientY })
    while (s.length > 1 && e.timeStamp - s[0].t > 120) s.shift()
  }
  const pc = () => { down.current = null } // a cancelled gesture never launches
  const pu = (e: RPointerEvent<HTMLDivElement>) => {
    const d = down.current
    if (!d || e.pointerId !== d.id) return
    down.current = null
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return launch(0, -1)
    const a = samples.current[0]
    const dt = Math.max(1, e.timeStamp - a.t)
    const vx = (e.clientX - a.x) / dt
    const vy = (e.clientY - a.y) / dt
    if (vy < -0.5) launch(vx, vy)
  }

  if (gone) return null
  const wide = glass && pickVariant('glass', 3) === 2 // the wave-peek slot is twice as wide, so her arm is not cropped at the slot edge while she slides in
  return (
    <div id="gate" ref={gate} className={out ? "gate out" : "gate"} role="dialog" aria-modal="true" aria-label="Age check" aria-hidden={glass ? true : undefined}>
      <span className="g18">18+</span>
      <div className="gwrap">
        <MascotSlot
          id="gm"
          intro
          shot="full"
          w={380}
          h={560}
          className="gm"
          label={<>3D mascot<br />holding the sign</>}
          bodyRef={mascot}
          style={{ position: 'relative', opacity: hidden0.current ? 0 : undefined, display: glass ? 'none' : undefined }}
        />
        {hurry && !glass && !denied && <div className="gbub" role="status">hurry up ♡</div>}
        <div className={signIn ? 'gsign in' : 'gsign'} id="gsign" ref={sign} style={glass || !signIn ? { visibility: 'hidden' } : undefined}>
          {denied ? (
            <>
              <h3>bye bye ♡</h3>
              <p>Come back when you’re older. She’ll wait (not really).</p>
            </>
          ) : (
            <>
              <span className="kick">hold up ✋</span>
              <h3>This place is<br />18+ only.</h3>
              <p>Lewd elf content ahead. Are you old enough to come in?</p>
              <div className="gbtns">
                <button className="btnp" id="gyes" ref={yesBtn} onClick={yes}>yes, I’m 18+ ♡</button>
                <button className="gno" id="gno" onClick={no}>no, get me out</button>
              </div>
              <small>We’ll remember your answer on this device for 30 minutes.</small>
            </>
          )}
        </div>
      </div>
      {glass && (
        <MascotSlot id="gglass" intro shot="glass" w={innerWidth * (wide ? 2 : 1)} h={innerHeight} label="" style={{ transform: GLASS_FROM[pickVariant('glass', 3)], left: wide ? -innerWidth / 2 : undefined }} />
      )}
      {glass && <div id="gglass-hit" onPointerDown={pd} onPointerMove={pm} onPointerUp={pu} onPointerCancel={pc} />}
      {glass &&
        createPortal(
          <div id="gate-fx" role="dialog" aria-modal="true" aria-label="Launch her">
            {smudges.map((k) => <i key={k} className={`smudge ${gv.current === 1 ? 'p' : 's'}${k}`} />)}
            {cue && (
              <>
                <span className="gcue" role="status" aria-live="polite">flick her away ↑</span>
                <button className="btnp glaunch" ref={launchBtn} onClick={() => launch(0, -1)}>launch her</button>
              </>
            )}
          </div>,
          document.body,
        )}
    </div>
  )
}
