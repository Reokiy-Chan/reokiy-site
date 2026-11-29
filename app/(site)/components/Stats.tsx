'use client'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { STAT_CAPTIONS, STAT_GONE, STAT_STEPS, STAT_TITLE, type StatItem } from '../content/stats'
import { reducedMotion, wait } from '../lib/motion'
import { useScrollProgress } from '../lib/useScrollProgress'
import MascotSlot from './MascotSlot'
import Odometer from './Odometer'
import { art } from '../content/art'
import '../styles/sections/stats.css'

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
/** Marquee thumbnails (same order as the mockup's image list). */
const MQ = [5, 6, 3, 4, 1, 2, 7]
const ROWS = Array.from({ length: 6 }, (_, r) => ({
  s: 48 + r * 7,
  tiles: Array.from({ length: 14 }, (_, k) => ({
    n: MQ[(k * 3 + r * 2) % MQ.length],
    pos: `${(k * 37 + r * 21) % 100}% ${(k * 53) % 100}%`,
  })),
}))

const delta = (it: StatItem) => it.deltaText ?? (it.deltaPct > 0 ? `▲ ${it.deltaPct}%` : it.deltaPct < 0 ? `▼ ${-it.deltaPct}% vs last month` : null)
const BAD: [number, number] = (() => {
  for (let s = 0; s < STAT_STEPS.length; s++) {
    const i = STAT_STEPS[s].items.findIndex((it) => it.deltaPct < 0)
    if (i >= 0) return [s, i]
  }
  return [-1, -1]
})()

type Gag = 'idle' | 'angry' | 'thrown'

export default function Stats() {
  const root = useRef<HTMLElement>(null)
  const pin = useRef<HTMLDivElement>(null)
  const smBody = useRef<HTMLDivElement>(null)
  const head = useRef<HTMLHeadingElement>(null)
  const badRef = useRef<HTMLDivElement>(null)
  const raw = useScrollProgress(root)
  const [reduced, setReduced] = useState(false)
  const [split, setSplit] = useState(false)
  const [gag, setGag] = useState<Gag>('idle')
  const [say, setSay] = useState<{ text: string; k: number } | null>(null)
  const thrown = useRef(false)
  const run = useRef<{ stop: () => void } | null>(null)

  useEffect(() => setReduced(reducedMotion()), [])
  const p = reduced ? 1 : raw
  const k = Math.min(STAT_STEPS.length - 1, Math.floor(p * 4))
  const local = clamp(p * 4 - k)

  useEffect(() => {
    const el = head.current
    if (!el) return
    const io = new IntersectionObserver((es) => es.forEach((x) => x.isIntersecting && setSplit(true)), { threshold: 0.3 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // Light scroll assist: when a slow scroll comes to rest near the middle of a step, ease to its resting point (the odometer
  // settled, her gag in view). A fast scroll is left alone, so nobody is held on a step they are rushing past.
  useEffect(() => {
    if (reduced || matchMedia('(max-width:767px)').matches) return
    const REST = 0.62
    let lastY = scrollY
    let lastT = performance.now()
    let peak = 0 // px/ms, decays between events
    let timer: ReturnType<typeof setTimeout> | undefined
    const onScroll = () => {
      const now = performance.now()
      const v = Math.abs(scrollY - lastY) / Math.max(1, now - lastT)
      peak = Math.max(v, peak * 0.6)
      lastY = scrollY
      lastT = now
      clearTimeout(timer)
      timer = setTimeout(settle, 160)
    }
    const settle = () => {
      const el = root.current
      if (!el || peak > 1.1) { peak = 0; return } // it was fast: skip the assist
      peak = 0
      const span = el.offsetHeight - innerHeight
      if (span <= 0) return
      const y0 = el.getBoundingClientRect().top + scrollY
      const q = (scrollY - y0) / span
      if (q <= 0 || q >= 1) return
      const st = q * 4
      const l = st - Math.floor(st)
      if (Math.abs(l - REST) > 0.3) return // only a light nudge, never a big pull
      const target = y0 + span * ((Math.floor(st) + REST) / 4)
      if (Math.abs(target - scrollY) > 4) scrollTo({ top: target, behavior: 'smooth' })
    }
    addEventListener('scroll', onScroll, { passive: true })
    return () => { removeEventListener('scroll', onScroll); clearTimeout(timer) }
  }, [reduced])

  // Mascot walks along with progress unless the throw gag is steering her.
  useEffect(() => {
    const m = smBody.current?.parentElement
    if (!run.current && m) m.style.left = `${4 + p * 40}vw`
  }, [p])

  // Mascot captions come from the step; a gag caption only lives on its own step.
  useEffect(() => setSay(null), [k])

  // The gag: once per pass (reset when scrolling back above its step), never for reduced motion or without the mascot.
  useEffect(() => {
    if (k < BAD[0]) {
      thrown.current = false
      if (!run.current) setGag('idle')
    }
    if (run.current && k !== BAD[0]) {
      run.current.stop()
      run.current = null
      const m = smBody.current?.parentElement
      if (m) m.style.left = `${4 + p * 40}vw`
      if (k > BAD[0]) {
        thrown.current = true
        setGag('thrown')
      } else setGag('idle')
    }
    const off = reduced || matchMedia('(max-width:767px)').matches
    if (off || BAD[0] < 0 || k !== BAD[0] || local <= 0.5 || thrown.current || run.current) return
    const sv = badRef.current
    const mascot = smBody.current?.parentElement
    const host = root.current
    const pn = pin.current
    if (!sv || !mascot || !host || !pn) return
    let live = true
    let fl: HTMLElement | null = null
    const step = k
    const cap = (text: string) => live && setSay({ text, k: step })
    // no scrolling until she has thrown the number away (safety release after 12 s)
    const block = (e: Event) => e.preventDefault()
    const keys = (e: KeyboardEvent) => { if ([' ', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'End', 'Home'].includes(e.key)) e.preventDefault() }
    addEventListener('wheel', block, { passive: false })
    addEventListener('touchmove', block, { passive: false })
    addEventListener('keydown', keys)
    const unlock = () => { removeEventListener('wheel', block); removeEventListener('touchmove', block); removeEventListener('keydown', keys); clearTimeout(safety) }
    const safety = setTimeout(unlock, 12000)
    run.current = {
      stop: () => {
        live = false
        unlock()
        fl?.remove()
        mascot.getAnimations().forEach((a) => a.cancel())
      },
    }
    ;(async () => {
      const r = sv.getBoundingClientRect()
      const pr = pn.getBoundingClientRect()
      mascot.style.transition = 'left .9s cubic-bezier(.76,0,.24,1)'
      mascot.style.left = `${r.left - pr.left - 130}px`
      cap('Spots it. Freezes. Ears down.')
      await wait(900)
      if (!live) return
      cap('Cheeks puff up. FURIOUS pout. Stomps twice.')
      setGag('angry')
      mascot.animate(
        [{ transform: 'none' }, { transform: 'translateY(-30px) scale(.9,1.12)' }, { transform: 'scale(1.15,.85)' }, { transform: 'translateY(-30px) scale(.9,1.12)' }, { transform: 'scale(1.15,.85)' }, { transform: 'none' }],
        { duration: 900 },
      )
      await wait(1000)
      if (!live) return
      cap('Grabs the number and YEETS it off the screen!')
      const o = sv.querySelector<HTMLElement>('.odo')
      if (!o) return
      const or = o.getBoundingClientRect()
      fl = o.cloneNode(true) as HTMLElement
      fl.classList.add('flyer')
      fl.removeAttribute('aria-label')
      fl.style.cssText = `left:${or.left}px;top:${or.top}px;font-size:${getComputedStyle(o).fontSize};transform-origin:50% 50%`
      host.appendChild(fl)
      setGag('thrown')
      let x = 0
      let y = 0
      let vy = -34
      let rot = 0
      let s = 1
      await new Promise<void>((res) => {
        const f = () => {
          if (!live) return res()
          vy += 1.6
          x += -14
          y += vy
          rot -= 16
          s *= 0.992
          fl!.style.transform = `translate(${x}px,${y}px) rotate(${rot}deg) scale(${s})`
          if (or.top + y > innerHeight + 400 || or.left + x < -900) res()
          else requestAnimationFrame(f)
        }
        f()
      })
      if (!live) return
      fl.remove()
      cap('Dusts off her hands. Smug. Pretends it never existed.')
      thrown.current = true
      unlock()
      run.current = null
    })().catch(() => {
      run.current?.stop()
      run.current = null
    })
  }, [k, local, reduced])
  useEffect(() => () => run.current?.stop(), [])

  const caption = say && say.k === k ? say.text : STAT_CAPTIONS[k]

  return (
    <section id="stats" ref={root}>
      <div className="stlist">
        <h2 className="sh2">{STAT_TITLE}</h2>
        {STAT_STEPS.map((st) => (
          <div className={st.big ? 'stb big' : 'stb'} key={st.name} style={{ '--sbg': `var(${st.bg})` } as CSSProperties}>
            <span className="stb-name">{st.name}</span>
            {st.items.map((it) => {
              const d = delta(it)
              const text = it.value.toLocaleString('en-US', { minimumFractionDigits: it.decimals ?? 0, maximumFractionDigits: it.decimals ?? 0 })
              return (
                <div className="sv" key={it.label}>
                  <span className="plat">{it.label}</span>
                  {d && <span className={it.deltaPct < 0 ? 'dl down' : 'dl'}>{d}</span>}
                  <span className="num">
                    {text}
                    {it.suffix && <span className="suf">{it.suffix}</span>}
                  </span>
                </div>
              )
            })}
          </div>
        ))}
      </div>
      <div className="pin" id="spin" ref={pin} style={{ '--sbg': `var(${STAT_STEPS[k].bg})` } as CSSProperties}>
        <div className="tilt" id="tilt" aria-hidden="true">
          {ROWS.map((row, r) => (
            <div className={r % 2 ? 'mrow rev' : 'mrow'} key={r} style={{ '--s': `${row.s}s` } as CSSProperties}>
              {[0, 1].flatMap((rep) =>
                row.tiles.map((t, i) => <i key={`${rep}-${i}`} style={{ backgroundImage: `url(${art(t.n)})`, backgroundPosition: t.pos }} />),
              )}
            </div>
          ))}
        </div>
        <div className="wash" />
        <div className="st-top">
          <h2 className={split ? 'split in' : 'split'} ref={head} aria-label={STAT_TITLE}>
            {[...STAT_TITLE].map((ch, i) => (
              <span className="ch" key={i} aria-hidden="true">
                <i style={{ transitionDelay: `${i * 45}ms` }}>{ch === ' ' ? ' ' : ch}</i>
              </span>
            ))}
          </h2>
          <span className="stepname glass">
            <span className="tl">
              <span id="snames" style={{ transform: `translateY(${-k * 1.3}em)` }}>
                {STAT_STEPS.map((s) => (
                  <b key={s.name}>{s.name}</b>
                ))}
              </span>
            </span>
          </span>
        </div>
        {STAT_STEPS.map((st, i) => (
          <div className={`step${st.big ? ' big' : ''}${i === k ? ' on' : ''}${i < k ? ' past' : ''}`} data-i={i} key={st.name}>
            {st.items.map((it, j) => {
              const bad = i === BAD[0] && j === BAD[1]
              const d = delta(it)
              return (
                <div
                  className={bad ? `sv${gag === 'angry' ? ' angry' : ''}${gag === 'thrown' ? ' thrown' : ''}` : 'sv'}
                  id={bad ? 'badsv' : undefined}
                  ref={bad ? badRef : undefined}
                  key={it.label}
                >
                  {bad && <span className="gone">{STAT_GONE}</span>}
                  {d && <span className={it.deltaPct < 0 ? 'dl down' : 'dl'}>{d}</span>}
                  <span className="plat">{it.label}</span>
                  <Odometer value={it.value} decimals={it.decimals} suffix={it.suffix} settle={i < k ? 1 : i === k ? clamp(local * 2.4) : 0} />
                </div>
              )
            })}
          </div>
        ))}
        <MascotSlot id="sm" w={240} h={470} caption={caption} style={{ left: '4vw' }} bodyRef={smBody} />
        <div className="track">
          <i id="tf" style={{ width: `${p * 100}%` }} />
          {[12.5, 37.5, 62.5, 87.5].map((l) => (
            <span key={l} style={{ left: `${l}%` }} />
          ))}
        </div>
      </div>
    </section>
  )
}
