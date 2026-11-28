'use client'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { CORRUPT_CAPTIONS, CORRUPT_ERROR, SAVES, TIPS } from '../content/journey'
import { anim, reducedMotion, wait } from '../lib/motion'
import { useScrollProgress } from '../lib/useScrollProgress'
import { useUnpinned } from '../lib/useUnpinned'
import MascotSlot from './MascotSlot'
import '../styles/sections/journey.css'

const N = SAVES.length
const eio = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const thumb = (src: string) => src // character art is already web-sized (no s_ sibling)
const label = (i: number) => (SAVES[i].corrupted ? `S̸A̷V̶E̵ 0${i + 1}` : i === N - 1 ? 'AUTOSAVE' : `SAVE 0${i + 1}`)

export default function Journey() {
  const root = useRef<HTMLElement>(null)
  const shot = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLElement>(null)
  const beam = useRef<HTMLSpanElement>(null)
  const jmBody = useRef<HTMLDivElement>(null)
  const tok = useRef(0)
  const glide = useRef(0)
  const p = useScrollProgress(root)
  const unpinned = useUnpinned()
  const idx = Math.min(N - 1, Math.floor(p * N))

  const [loading, setLoading] = useState(false)
  const [tip, setTip] = useState(0)
  const [shown, setShown] = useState<number | null>(null)
  const [inN, setInN] = useState(0)
  const [glitch, setGlitch] = useState(false)
  const [err, setErr] = useState(false)
  const [cap, setCap] = useState('…')
  const [split, setSplit] = useState(false)
  const head = useRef<HTMLHeadingElement>(null)

  // Everything below is derived from the scroll position (idx) only. Each load owns a token;
  // a newer load (or unmount) invalidates every await of the older one.
  useEffect(() => {
    const t = ++tok.current
    const live = () => t === tok.current
    if (unpinned) return // the list shows every save; nothing loads
    const s = SAVES[idx]
    setTip(idx % TIPS.length)
    setGlitch(false)
    setErr(false)

    if (reducedMotion()) {
      setLoading(false)
      setShown(idx)
      setInN(s.achievements.length)
      setCap(s.corrupted ? CORRUPT_CAPTIONS.fixed : s.respawn)
      return
    }

    ;(async () => {
      setLoading(true)
      if (bar.current) {
        await anim(bar.current, [{ width: '0%' }, { width: '70%', offset: 0.5 }, { width: '100%' }], {
          duration: s.corrupted ? 900 : 550,
          easing: 'ease-in',
        }).catch(() => {})
      }
      if (!live()) return
      setShown(idx)
      setInN(0)
      setLoading(false)
      s.achievements.forEach((_, k) =>
        setTimeout(() => {
          if (live()) setInN(k + 1)
        }, 300 + k * 160),
      )
      beam.current?.animate(
        [{ transform: 'scaleX(0)', opacity: 1 }, { transform: 'scaleX(1)', opacity: 1, offset: 0.3 }, { transform: 'scaleX(.05)', opacity: 0 }],
        { duration: 900, easing: 'ease-out' },
      )
      jmBody.current?.animate(
        [
          { transform: 'scaleY(0)', opacity: 0 },
          { transform: 'scale(.8,1.25)', opacity: 1, offset: 0.5 },
          { transform: 'scale(1.1,.9)', offset: 0.75 },
          { transform: 'none' },
        ],
        { duration: 800, delay: 150, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'backwards' },
      )
      if (!s.corrupted) {
        setCap(s.respawn)
        return
      }
      setGlitch(true)
      setErr(true)
      setCap(CORRUPT_CAPTIONS.wrong)
      await wait(1800)
      if (!live()) return
      setCap(CORRUPT_CAPTIONS.bonk)
      shot.current?.animate([{ transform: 'none' }, { transform: 'translate(14px,-6px) rotate(1deg)' }, { transform: 'none' }], { duration: 260 })
      await wait(260)
      if (!live()) return
      setGlitch(false)
      setErr(false)
      setCap(CORRUPT_CAPTIONS.fixed)
    })()
  }, [idx, unpinned])

  useEffect(() => () => void tok.current++, [])

  // split heading reveal (mockup: IntersectionObserver at .3)
  useEffect(() => {
    const el = head.current
    if (!el) return
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setSplit(true)), { threshold: 0.3 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const go = (i: number) => {
    const el = root.current
    if (!el) return
    const y = el.getBoundingClientRect().top + scrollY + (el.offsetHeight - innerHeight) * ((i + 0.5) / N)
    const id = ++glide.current
    if (reducedMotion()) {
      scrollTo(0, y)
      return
    }
    const y0 = scrollY
    const t0 = performance.now()
    const f = (now: number) => {
      if (id !== glide.current) return
      const k = Math.min(1, (now - t0) / 700)
      scrollTo(0, y0 + (y - y0) * eio(k))
      if (k < 1) requestAnimationFrame(f)
    }
    requestAnimationFrame(f)
  }
  const key = (e: KeyboardEvent, i: number) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      go(i)
    }
  }

  const cur = shown === null ? null : SAVES[shown]

  return (
    <section id="journey" ref={root}>
      <div className="jlist">
        <span className="kick">how she got here</span>
        <h2 className="sh2">journey</h2>
        <ol>
          {SAVES.map((s, i) => (
            <li key={s.title} className={s.corrupted ? 'jc bad' : 'jc'}>
              <div className="jc-img" style={{ backgroundImage: `url(${s.image})` }} role="img" aria-label={s.title} />
              <div className="jc-top">
                <b>
                  {label(i)} · {s.title}
                </b>
                <span className="lv">Lv {s.level}</span>
              </div>
              <small>{s.date}</small>
              <div className="jc-st">
                {s.stats.map(([v, l]) => (
                  <span key={l}>
                    <b>{v}</b>
                    <small>{l}</small>
                  </span>
                ))}
              </div>
              <div className="jc-ach">
                {s.achievements.map((a) => (
                  <span key={a}>{a}</span>
                ))}
              </div>
            </li>
          ))}
        </ol>
      </div>
      <div className="pin" id="jpin">
        <div className="scan" />
        <div className="jtop">
          <div>
            <span className="kick">how she got here</span>
            <h2 className={split ? 'sh2 split in' : 'sh2 split'} ref={head} aria-label="journey">
              {[...'journey'].map((c, i) => (
                <span className="ch" key={i} aria-hidden="true">
                  <i style={{ transitionDelay: `${i * 45}ms` }}>{c}</i>
                </span>
              ))}
            </h2>
          </div>
          <span className="lg2">
            LOAD GAME <small>select a save · or just scroll</small>
          </span>
        </div>
        <div className="saves" id="saves">
          {SAVES.map((s, i) => (
            <div
              key={s.title}
              className={`sav${s.corrupted ? ' bad' : ''}${i === idx ? ' on' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => go(i)}
              onKeyDown={(e) => key(e, i)}
            >
              <i className="th" style={{ backgroundImage: `url(${thumb(s.image)})` }} />
              <span>
                <b>
                  {label(i)} · {s.title}
                </b>
                <small>{s.date}</small>
              </span>
              <span className="lv">Lv {s.level}</span>
            </div>
          ))}
        </div>
        <div className="prev" id="prev">
          <div className={glitch ? 'shot glitch' : 'shot'} id="shot" ref={shot} style={cur ? { backgroundImage: `url(${cur.image})` } : undefined}>
            <div className={loading ? 'ld on' : 'ld'} id="ld">
              <span>LOADING SAVE…</span>
              <b>
                <i id="ldb" ref={bar} />
              </b>
              <small id="ldt">{TIPS[tip]}</small>
            </div>
            <span className="beam" id="beam" ref={beam} />
            <MascotSlot id="jm" w={240} h={470} label={<>3D mascot<br />respawning</>} caption={cap} className={glitch ? 'glitchy' : undefined} bodyRef={jmBody} />
            {err && <div className="gerr">{CORRUPT_ERROR}</div>}
          </div>
          <div className="meta">
            <h3 id="pt">{cur ? cur.title : SAVES[0].title}</h3>
            <div className="jst" id="pst">
              {cur?.stats.map(([v, l]) => (
                <span key={`${shown}-${l}`}>
                  <b>{v}</b>
                  <small>{l}</small>
                </span>
              ))}
            </div>
            <div className="ach" id="pach">
              {cur?.achievements.map((a, k) => (
                <span key={`${shown}-${k}`} className={k < inN ? 'in' : undefined}>
                  {a}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
