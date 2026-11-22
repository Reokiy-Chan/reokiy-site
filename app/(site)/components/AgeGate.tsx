'use client'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { anim, reducedMotion } from '../lib/motion'
import '../styles/sections/gate.css'

const DAY = 864e5

/** True when the gate may be skipped: no ?gate, and a fresh rk-age timestamp (or the rk_age cookie). */
export function ageRemembered(): boolean {
  if (location.search.includes('gate')) return false
  try {
    const t = +(localStorage.getItem('rk-age') ?? 0)
    if (t && Date.now() - t < 30 * DAY) return true
  } catch {}
  try {
    return document.cookie.split('; ').includes('rk_age=1')
  } catch {
    return false
  }
}

export function setAgeCookie() {
  try { document.cookie = 'rk_age=1; max-age=' + 30 * 86400 + '; path=/; SameSite=Lax' } catch {}
}

function remember() {
  try { localStorage.setItem('rk-age', String(Date.now())) } catch {}
  setAgeCookie()
}

export default function AgeGate({ onPass }: { onPass: () => void }) {
  const sign = useRef<HTMLDivElement>(null)
  const mascot = useRef<HTMLDivElement>(null)
  const [out, setOut] = useState(false)
  const [denied, setDenied] = useState(false)
  const [gone, setGone] = useState(false)
  const alive = useRef(true)
  const used = useRef(false)
  const yesBtn = useRef<HTMLButtonElement>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])

  useEffect(() => {
    alive.current = true
    yesBtn.current?.focus({ preventScroll: true })
    return () => {
      alive.current = false
      timers.current.forEach(clearTimeout)
    }
  }, [])

  const yes = async () => {
    if (used.current) return
    used.current = true
    remember()
    if (!reducedMotion()) {
      await anim(sign.current!, [{ transform: 'none' }, { transform: 'translate(60vw,-60vh) rotate(160deg)' }], { duration: 700, easing: 'cubic-bezier(.5,-0.4,.7,.6)' })
      await anim(
        mascot.current!,
        [{ transform: 'none' }, { transform: 'scale(1.15,.85)' }, { transform: 'translateY(-30px) scale(.9,1.1)' }, { transform: 'none' }],
        { duration: 500, easing: 'cubic-bezier(.34,1.56,.64,1)' },
      )
    }
    if (!alive.current) return
    setOut(true)
    onPass()
    timers.current.push(setTimeout(() => setGone(true), 1100))
  }

  const no = () => {
    setDenied(true)
    timers.current.push(setTimeout(() => (location.href = 'https://www.google.com'), 1600))
  }

  if (gone) return null
  return (
    <div id="gate" className={out ? 'gate out' : 'gate'} role="dialog" aria-modal="true" aria-label="Age check">
      <span className="g18">18+</span>
      <div className="gwrap">
        <div className="m gm" id="gm" style={{ '--w': '120px', '--h': '230px', position: 'relative' } as CSSProperties}>
          <div className="body" ref={mascot}>3D mascot<br />holding the sign</div>
        </div>
        <div className="gsign" id="gsign" ref={sign}>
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
              <small>We’ll remember your answer on this device for 30 days.</small>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
