'use client'
// The /c sign-off: a low strip, a tiny bedroom. She closes the shop for the night: when the strip is half on screen she walks in yawning, curls
// up on the pillow under the blanket (the real 3D mascot, drawn between the bed and the blanket) and the light goes off. The cord toggles the
// light (lights on wakes her). Without 3D (phones, reduced motion, no WebGL) the lump under the blanket is her. "leave an order" fires the same
// ck:request the product cards do. Her slot is data-away until she arrives, and an overlay slot wins the stage's pick while she is in bed.
import { openTerms } from './TermsSheet'
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { clampToFooter } from '../../../(site)/lib/footerClamp'
import { ICONS } from '../../../(site)/content/links'
import { glideTo, isGliding, reducedMotion, wait } from '../../../(site)/lib/motion'
import { say } from '../../../(site)/mascot/bubble'
import { getPose, setPose, type Pose } from '../../../(site)/mascot/director'
import { gagPose } from '../../../(site)/mascot/flags'
import { claim, isHolder, mascotOn, onMascotOn, unclaim } from '../../../(site)/mascot/presence'
import MascotSlot from '../../../(site)/components/MascotSlot'
import { mainUrl } from '../../../(site)/lib/commissionsUrl'
import { Split } from './kit'
import './footer.css'

const MINE: Pose[] = ['yawnArrive', 'sleepTurntable', 'sitWave']
const EXT = { target: '_blank', rel: 'noopener noreferrer' } as const
const SOC = [
  { key: 'Discord', label: 'discord', color: '#5865F2', href: 'https://discord.com/invite/CSxbWqjsaC' },
  { key: 'X', label: 'x / twitter', color: '#e8195c', href: 'https://x.com/Reoki14' },
  { key: 'Bluesky', label: 'bluesky', color: '#0085ff', href: 'https://bsky.app/profile/reokiy.bsky.social' },
  { key: 'Kofi', label: 'ko-fi', color: '#FF5E5B', href: 'https://ko-fi.com/reokiy14' },
]
const STARS = Array.from({ length: 22 }, (_, i) => {
  const r = (n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1
  // rounded so server and client print the same style strings
  return { x: Math.round(r(1) * 1000) / 10, y: Math.round(r(2) * 620) / 10, s: 2 + Math.round(r(3) * 3), d: Math.round(r(4) * 30) / 10 }
})

const glide = (e: MouseEvent<HTMLAnchorElement>) => {
  const id = e.currentTarget.getAttribute('href')?.slice(1)
  const t = id ? document.getElementById(id) : null
  if (t) { e.preventDefault(); glideTo(t) }
}

export default function Footer({ type }: { type?: string }) {
  const root = useRef<HTMLElement>(null)
  const slot = useRef<HTMLElement | null>(null)
  const bead = useRef<HTMLButtonElement>(null)
  const [dark, setDark] = useState(false)
  const [here, setHere] = useState(false)
  const [lie, setLie] = useState(false)
  const [on3d, setOn3d] = useState(false)
  const darkRef = useRef(dark)
  darkRef.current = dark
  const hereRef = useRef(here)
  hereRef.current = here
  const on3dRef = useRef(on3d)
  on3dRef.current = on3d
  const touched = useRef(false)
  const run = useRef(0)
  const pulls = useRef(0)
  const lieDown = () => {
    setLie(true)
    gagPose('cnight:sleep', 'sleepTurntable')
  }

  const tug = () => bead.current?.animate([{ translate: '0 0' }, { translate: '0 22px', offset: 0.35 }, { translate: '0 -5px', offset: 0.7 }, { translate: '0 0' }], { duration: 620, easing: 'cubic-bezier(.34,1.56,.64,1)' })

  // the page ends here: no scrolling past the footer
  useEffect(() => (root.current ? clampToFooter(root.current) : undefined), [])
  // With her: she arrives when the strip is half on screen (yawns, lies down, the light goes off) and leaves when it scrolls away.
  // Without her: the light goes off when the strip is mostly on screen and comes back on when you leave (unless you pulled the cord yourself).
  useEffect(() => {
    const sec = root.current
    const el = slot.current
    if (!sec || !el) return
    let on = mascotOn()
    setOn3d(on)
    let state: 'away' | 'here' = 'away'
    let t = 0
    el.setAttribute('data-away', '')
    el.setAttribute('data-host', '') // the canvas stays inside her slot, so the blanket drawn above the slot covers her
    const leave = () => {
      if (state === 'away') return
      state = 'away'
      run.current++
      el.setAttribute('data-away', '')
      setHere(false)
      setLie(false)
      if (isHolder('cnight') && MINE.includes(getPose())) setPose('idle')
      unclaim('cnight')
    }
    const arrive = async () => {
      state = 'here'
      const my = ++run.current
      while (isGliding() && my === run.current) await wait(80)
      await wait(400)
      if (my !== run.current) return
      claim('cnight', leave)
      el.removeAttribute('data-away')
      window.dispatchEvent(new Event('scroll')) // wake the stage
      setHere(true)
      gagPose('cnight:arrive', 'yawnArrive')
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
    const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches
    let lastR = 0 // the strip's last visible share: if she becomes available (models ready) while you are already down here, she arrives then
    const io = new IntersectionObserver((es) => {
      const e = es[es.length - 1]
      const r = e.intersectionRect.height / (Math.min(e.boundingClientRect.height, innerHeight) || 1)
      lastR = r
      if (on) {
        if (state === 'away' && r >= 0.5) arrive()
        else if (state === 'here' && r < 0.15) { leave(); setDark(false) }
        return
      }
      clearTimeout(t)
      if (r >= 0.6 && !darkRef.current && !touched.current) t = window.setTimeout(() => { tug(); setDark(true) }, reduce ? 0 : 700)
      else if (r < 0.15) { touched.current = false; if (darkRef.current) setDark(false) }
    }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20) })
    io.observe(sec)
    const offOn = onMascotOn((n) => { on = n; setOn3d(n); if (!n) leave(); else if (state === 'away' && lastR >= 0.5) arrive() })
    return () => { clearTimeout(t); io.disconnect(); offOn(); leave() }
  }, [])

  // The cord. With her: lights on wakes her (flustered), and she drifts back off on her own.
  const pull = async () => {
    tug()
    touched.current = true
    if (!on3dRef.current) { setDark((d) => !d); return }
    const my = ++run.current
    if (!darkRef.current) {
      setDark(true)
      if (hereRef.current) lieDown()
      return
    }
    setDark(false)
    pulls.current++
    if (!hereRef.current || reducedMotion()) return
    setLie(false)
    // sitting up keeps her inside the strip (standing she would poke out of it)
    gagPose('cnight:wake', 'sitWave')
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
  const order = () => window.dispatchEvent(new CustomEvent('ck:request', { detail: { type } }))

  return (
    <footer className="cft" ref={root} data-dark={dark ? '' : undefined} data-here={here ? '' : undefined} data-lie={lie ? '' : undefined} data-3d={on3d ? '' : undefined}>
      <div className="cft-sky" aria-hidden="true">
        {STARS.map((s, i) => <i key={i} style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s, animationDelay: `${s.d}s` }} />)}
        <svg className="cft-moon" viewBox="0 0 100 100"><path d="M64 8a44 44 0 1 0 28 72A36 36 0 0 1 64 8z" /></svg>
      </div>
      <div className="cft-glow" aria-hidden="true" />

      <div className="cft-lamp">
        <svg className="cft-shade" viewBox="0 0 160 120" aria-hidden="true">
          <line x1="80" y1="-60" x2="80" y2="14" />
          <path className="cap" d="M66 6h28v14H66z" />
          <path className="hood" d="M46 20h68l34 66H12z" />
          <ellipse className="bulb" cx="80" cy="90" rx="18" ry="11" />
        </svg>
        <span className="cft-chain" aria-hidden="true" />
        <button type="button" ref={bead} className="cft-bead" onClick={pull} aria-pressed={!dark} aria-label={dark ? 'turn the light on' : 'turn the light off'}><i /></button>
      </div>

      <div className="cft-copy">
        <span className="kick">{dark ? 'shh, she is asleep' : on3d && here ? 'somebody is very awake now' : 'one more thing'}</span>
        <Split className="cft-h" text="closed for tonight" />
        <p className="cft-sub">orders open tomorrow ♡</p>
        <div className="cft-row">
          <button type="button" className="cft-btn" onClick={order}>leave an order</button>
          <span className="cft-now"><b><i className="live" />open · 3 slots</b><span>about 2 weeks per order · replies within a day</span></span>
        </div>
      </div>

      <div className="cft-side">
        <nav className="cft-soc" aria-label="socials">
          {SOC.map((s) => (
            <a key={s.key} href={s.href} title={s.label} aria-label={s.label} style={{ '--ac': s.color } as CSSProperties} {...EXT}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[s.key]} /></svg>
            </a>
          ))}
        </nav>
        <nav className="cft-links" aria-label="footer">
          <a href="#order" onClick={glide}>products</a><a href="#how" onClick={glide}>how it works</a><a href="#order-page" onClick={glide}>your order</a><a href="#faq" onClick={glide}>questions</a><a href="/c/tos" onClick={(e) => { e.preventDefault(); openTerms() }}>terms</a>
        </nav>
        <a className="cft-up cft-home" href="https://reokiy.s7lver.xyz/" onClick={(e) => { e.currentTarget.href = mainUrl() + '/' }}>← back to the main site</a>
        <p className="cft-fine">18+ only. 50% up front. no reselling. credit me when you post.</p>
      </div>

      {/* three layers: bed and pillow behind, her canvas in the middle (hosted in her slot), blanket and mattress edge in FRONT of her */}
      <div className="cft-bed" aria-hidden="true">
        <div className="cft-pillow"><span className="cft-head" /></div>
        <div className="cft-zz">{['z', 'z', 'Z'].map((z, i) => <b key={i} style={{ animationDelay: `${i * 0.9}s` }}>{z}</b>)}</div>
      </div>
      <MascotSlot id="cs-night" slotRef={slot} w={190} h={180} shot="full" label="" className="cft-nm" overlay away />
      <div className="cft-bedf" aria-hidden="true">
        <div className="cft-blanket"><span className="cft-lump" /></div>
      </div>

      <div className="cft-sign">
        <span suppressHydrationWarning>© {new Date().getFullYear()} reokiy · made by hand in vrchat ♡</span>
        <a className="cft-up" href="#top" onClick={glide}>
          back to top
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" /></svg>
        </a>
      </div>
    </footer>
  )
}
