'use client'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { clampToFooter } from '../lib/footerClamp'
import { trackLiveClick } from '../../components/FanslyLiveBanner'
import { FANSLY_LIVE_URL, ICONS, SOCIALS } from '../content/links'
import { say } from '../mascot/bubble'
import { getPose, setPose, type Pose } from '../mascot/director'
import { gagPose } from '../mascot/flags'
import { claim, isHolder, mascotOn, onMascotOn, setSticky, unclaim } from '../mascot/presence'
import { glideTo, isGliding, reducedMotion, wait } from '../lib/motion'
import type { HeroLive } from './Hero'
import MascotSlot from './MascotSlot'
import '../styles/sections/footer.css'

// The page's only sign-off, a low strip: socials, back to the top, and her bed. She walks in yawning, curls up on the pillow and the lamp
// clicks off; pulling the cord wakes her (she sits up, waves: "i wasn't sleeping!"). While she is in bed no section takes her (sticky holder).
// Without her (phones, reduced motion, no WebGL) the lump under the blanket does the sleeping.

const MINE: Pose[] = ['yawnArrive', 'sleepTurntable', 'sitWave']
const EXT = { target: '_blank', rel: 'noopener noreferrer' } as const
const STARS = Array.from({ length: 26 }, (_, i) => {
  const r = (n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1
  // rounded so server and client print the same style strings
  return { x: Math.round(r(1) * 1000) / 10, y: Math.round(r(2) * 620) / 10, s: 2 + Math.round(r(3) * 3), d: Math.round(r(4) * 30) / 10 }
})
const TITLE = 'nighty night'

export default function Footer({ live }: { live: HeroLive }) {
  const fanslyHref = (href: string) => (live.isLive ? live.url || FANSLY_LIVE_URL : href)
  const root = useRef<HTMLElement>(null)
  const slot = useRef<HTMLElement | null>(null)
  const bead = useRef<HTMLButtonElement>(null)
  const [dark, setDark] = useState(false)
  const [split, setSplit] = useState(false)
  const [here, setHere] = useState(false)
  const [lie, setLie] = useState(false)
  const darkRef = useRef(dark)
  darkRef.current = dark
  const run = useRef(0)
  const pulls = useRef(0)
  // lying in bed: the slot turns her view 90° (stage.ts data-roll), so the idle breathing reads as sleeping on her side
  useEffect(() => {
    const el = slot.current
    if (!el) return
    if (lie) el.setAttribute('data-roll', '-90')
    else el.removeAttribute('data-roll')
  }, [lie])
  const lieDown = () => {
    setLie(true)
    gagPose('night:sleep', 'sleepTurntable')
  }

  // the page ends here: no scrolling past the footer
  useEffect(() => (root.current ? clampToFooter(root.current) : undefined), [])

  const tug = () => bead.current?.animate([{ translate: '0 0' }, { translate: '0 26px', offset: 0.35 }, { translate: '0 -6px', offset: 0.7 }, { translate: '0 0' }], { duration: 620, easing: 'cubic-bezier(.34,1.56,.64,1)' })

  // She arrives when the footer is half on screen and leaves when it scrolls away.
  useEffect(() => {
    const sec = root.current
    const el = slot.current
    if (!sec || !el) return
    let on = mascotOn()
    let state: 'away' | 'here' = 'away'
    el.setAttribute('data-away', '')
    el.setAttribute('data-host', '') // the canvas stays inside her slot (even for an over/under pose), so the blanket drawn above the slot covers her
    const leave = () => {
      if (state === 'away') return
      state = 'away'
      run.current++
      el.setAttribute('data-away', '')
      setHere(false)
      setLie(false)
      setSticky('night', false)
      if (isHolder('night') && MINE.includes(getPose())) setPose('idle')
      unclaim('night')
    }
    const arrive = async () => {
      state = 'here'
      const my = ++run.current
      while (isGliding() && my === run.current) await wait(80)
      await wait(400)
      if (my !== run.current) return
      if (!on) {
        // no mascot: the lump under the blanket is already asleep, the light just goes
        if (!darkRef.current) { await wait(900); if (my === run.current) { tug(); setDark(true) } }
        return
      }
      claim('night', leave)
      setSticky('night', true)
      el.removeAttribute('data-away')
      window.dispatchEvent(new Event('scroll')) // wake the stage
      setHere(true)
      gagPose('night:arrive', 'yawnArrive')
      say('*yaaawn*')
      await wait(2500)
      if (my !== run.current) return
      lieDown()
      await wait(1100)
      if (my !== run.current) return
      say('night night ♡')
      tug()
      setDark(true)
    }
    let r = 0
    const io = new IntersectionObserver((es) => {
      const e = es[es.length - 1]
      r = e.intersectionRect.height / (Math.min(e.boundingClientRect.height, innerHeight) || 1)
      if (state === 'away' && r >= 0.5) arrive()
      else if (state === 'here' && r < 0.15) { leave(); setDark(false) }
    }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20) })
    io.observe(sec)
    const offOn = onMascotOn((n) => { on = n; if (!n) leave() })
    return () => {
      io.disconnect()
      offOn()
      leave()
    }
  }, [])

  useEffect(() => {
    const el = root.current?.querySelector('h2')
    if (!el) return
    const io = new IntersectionObserver((es) => es.forEach((x) => x.isIntersecting && setSplit(true)), { threshold: 0.3 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // The cord: lights on wakes her (flustered), and she drifts back off on her own.
  const pull = async () => {
    tug()
    const my = ++run.current
    if (!darkRef.current) {
      setDark(true)
      if (here) lieDown()
      return
    }
    setDark(false)
    pulls.current++
    if (!here || reducedMotion()) return
    setLie(false)
    // sitting up keeps her inside the strip (standing she would poke out of it)
    gagPose('night:wake', 'sitWave')
    say(pulls.current > 2 ? 'ok, you win. ONE more scroll' : "i wasn't sleeping!")
    await wait(2400)
    if (my !== run.current) return
    say('come see me ♡')
    await wait(1500)
    if (my !== run.current) return
    lieDown()
    await wait(1400)
    if (my !== run.current) return
    say('five more minutes ♡')
    if (my !== run.current) return
    tug()
    setDark(true)
  }

  return (
    <footer id="night" ref={root} data-dark={dark ? '' : undefined} data-here={here ? '' : undefined} data-lie={lie ? '' : undefined}>
      <div className="sky" aria-hidden="true">
        {STARS.map((s, i) => <i key={i} style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s, animationDelay: `${s.d}s` }} />)}
        <svg className="moon" viewBox="0 0 100 100"><path d="M64 8a44 44 0 1 0 28 72A36 36 0 0 1 64 8z" /></svg>
      </div>
      <div className="glow" aria-hidden="true" />

      <div className="lamp">
        <svg className="shade" viewBox="0 0 160 120" aria-hidden="true">
          <line x1="80" y1="-60" x2="80" y2="14" />
          <path className="cap" d="M66 6h28v14H66z" />
          <path className="hood" d="M46 20h68l34 66H12z" />
          <ellipse className="bulb" cx="80" cy="90" rx="18" ry="11" />
        </svg>
        <span className="chain" aria-hidden="true" />
        <button type="button" ref={bead} className="bead" onClick={pull} aria-pressed={!dark} aria-label={dark ? 'turn the light on' : 'turn the light off'}>
          <i />
        </button>
        <span className="hint" aria-hidden="true">pull</span>
      </div>

      <div className="copy">
        <span className="kick">that&apos;s all of me</span>
        <h2 className={split ? 'split in' : 'split'} aria-label={TITLE}>
          {TITLE.split(' ').map((w, k) => (
            <span className="w" key={k}>
              {[...w].map((ch, i) => (
                <span className="ch" key={i} aria-hidden="true">
                  <i style={{ transitionDelay: `${(k * 6 + i) * 45}ms` }}>{ch}</i>
                </span>
              ))}
            </span>
          ))}
        </h2>
        <p className="sub">{dark ? 'shh, she is asleep. come see me ♡' : 'somebody is very awake now'}</p>
      </div>

      <nav className="socials" aria-label="socials">
        {SOCIALS.map((s) => (
          <a key={s.key} href={s.key === 'Fansly' ? fanslyHref(s.href) : s.href} title={s.label} aria-label={s.label} style={{ '--ac': s.color } as CSSProperties} onClick={() => { if (s.key === 'Fansly' && live.isLive) trackLiveClick(null) }} {...EXT}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[s.key]} /></svg>
          </a>
        ))}
      </nav>

      {/* three layers: bed and pillow behind, her canvas in the middle (hosted in her slot), blanket and mattress edge in FRONT of her */}
      <div className="bed" aria-hidden="true">
        <div className="pillow" />
        <div className="zz">{['z', 'z', 'Z'].map((z, i) => <b key={i} style={{ animationDelay: `${i * 0.9}s` }}>{z}</b>)}</div>
      </div>
      <MascotSlot id="nm" slotRef={slot} w={190} h={180} shot="full" label="mascot" caption="curled up on the pillow, out like a light" />
      <div className="bedf" aria-hidden="true">
        <div className="blanket"><span className="lump" /></div>
      </div>

      <div className="sign">
        <span suppressHydrationWarning>With love from silvy</span>
        <button type="button" className="up" onClick={() => { const h = document.getElementById('home'); if (h) glideTo(h) }}>
          back to the tops
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" /></svg>
        </button>
      </div>
    </footer>
  )
}
