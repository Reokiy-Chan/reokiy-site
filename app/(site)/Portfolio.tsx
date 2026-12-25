'use client'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import AgeGate, { ageRemembered, setAgeCookie } from './components/AgeGate'
import Collabs from './components/Collabs'
import Commissions from './components/Commissions'
import Family from './components/Family'
import Stats from './components/Stats'
import Links from './components/Links'
import Footer from './components/Footer'
import Music from './components/Music'
import Raffles from './components/Raffles'
import Hero, { type HeroLive } from './components/Hero'
import Loader from './components/Loader'
import Countdown from './components/Countdown'
import MascotLayer from './components/MascotLayer'
import Nav from './components/Nav'
import RhythmBreakers from './components/RhythmBreakers'
import ScrollScold from './components/ScrollScold'
import TrackingBeacon from '../components/TrackingBeacon'
import { consumeReturning } from './lib/returning'
import { getLoad, onLoad } from './mascot/progress'
import { useDiscord } from '../hooks/useDiscord'
import { RedeemProvider } from './components/RedeemPopup'
import PromoPopup from './components/PromoPopup'
import './styles/base.css'

type Phase = 'gate' | 'loader' | 'done'
const DESKTOP = '(min-width:768px) and (hover:hover) and (pointer:fine)'

type Props = { gated: boolean; images: string[]; live: HeroLive; countdown?: { end: number; now: number } | null }

/** Before launch (NEXT_PUBLIC_COUNTDOWN_END in the future) only the countdown room is mounted; "come in ♡" mounts the site. */
export default function Portfolio({ countdown, ...p }: Props) {
  if (countdown) return <Countdown end={countdown.end} now={countdown.now} onEnter={() => { location.replace(location.pathname) }} />
  return <Site {...p} />
}

function Site({ gated, images, live }: Omit<Props, 'countdown'>) {
  const [phase, setPhase] = useState<Phase>(gated ? 'gate' : 'loader')
  const [gateOpen, setGateOpen] = useState(gated)
  const [veil, setVeil] = useState(false) // back from Discord: no intro, but the page waits (behind a veil) until she is ready
  const [veilPct, setVeilPct] = useState(0)
  const heroTitle = useRef<HTMLHeadingElement>(null)
  const heroPanel = useRef<HTMLDivElement>(null)
  const discord = useDiscord() // one Lanyard socket for Hero and Links

  // The page starts locked (loader state). The client also honours a remembered age and ?gate.
  useLayoutEffect(() => {
    document.body.classList.add('locked')
    // a refresh used to restore the old scroll (bottom of the page) under the intro: always open at the top, unless the URL has a #section
    history.scrollRestoration = 'manual'
    if (!location.hash) scrollTo(0, 0)
    if (consumeReturning()) {
      // back from Discord: the intro already played, go straight to the page instead of replaying it. It used to open with no mascot and no models yet:
      // the page stays locked behind a veil until she is ready (or the load fails, or 30 s pass)
      setPhase('done')
      setGateOpen(false)
      setVeil(true)
    } else if (location.search.includes('gate')) {
      setPhase('gate')
      setGateOpen(true)
    } else if (gated && ageRemembered()) {
      setPhase('loader')
      setGateOpen(false)
      setAgeCookie() // localStorage said yes but the cookie is gone: restore it so the server skips the gate next time
    }
    return () => document.body.classList.remove('locked')
  }, [gated])

  useEffect(() => {
    if (!veil) return
    const t0 = Date.now()
    let done = false
    const check = () => {
      const l = getLoad()
      setVeilPct(l.pct)
      if (done || !(l.state === 'ready' || l.state === 'off' || l.reduced || Date.now() - t0 > 30000)) return
      done = true
      document.body.classList.remove('locked')
      setVeil(false)
    }
    const iv = setInterval(check, 150)
    const off = onLoad(check)
    check()
    return () => { clearInterval(iv); off() }
  }, [veil])

  // Infinite CSS animations of sections that are off screen are paused (see base.css, section[data-off]).
  useEffect(() => {
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => (e.isIntersecting ? e.target.removeAttribute('data-off') : e.target.setAttribute('data-off', ''))),
      { rootMargin: '300px 0px' },
    )
    document.querySelectorAll('main > section').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (phase !== 'done' || veil || location.hash !== '#redeem-code') return
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById('redeem-code')
      target?.scrollIntoView({ block: 'center' })
      target?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [phase, veil])

  const unlock = () => {
    document.body.classList.remove('locked')
    setPhase('done')
    if (location.hash !== '#redeem-code') setTimeout(() => { const h = document.getElementById('home'); h?.setAttribute('tabindex', '-1'); h?.focus({ preventScroll: true }) }, 0)
  }

  return (
    <RedeemProvider>
      {/* the 3D model starts downloading with the HTML, not after hydration (desktop only, same query as MascotLayer) */}
      <link rel="preload" href="/mascot/serene/airi.lite.glb" as="fetch" crossOrigin="anonymous" media={DESKTOP} />
      <link rel="preload" href="/mascot/serene/mats.json" as="fetch" crossOrigin="anonymous" media={DESKTOP} />
      <TrackingBeacon />
      <div inert={phase !== 'done' || veil}>
        <a className="skip-main" href="#main-content">Skip to main content</a>
        <Nav />
        <main id="main-content" tabIndex={-1}>
          <Hero images={images} live={live} discord={discord} revealed={phase === 'done' && !veil} titleRef={heroTitle} panelRef={heroPanel} />
          <Family />
          <Collabs />
          <Stats />
          <Commissions />
          <Raffles />
          <Music />
          <Links live={live} discord={discord} images={images} />
        </main>
        <Footer live={live} />
      </div>
      <MascotLayer ready />
      <RhythmBreakers />
      <ScrollScold />
      {veil && (
        <div role="status" aria-live="polite" style={{ position: 'fixed', inset: 0, zIndex: 9000, display: 'grid', placeItems: 'center', background: 'var(--milk)', color: 'var(--ink)', font: '600 13px var(--fb)', letterSpacing: '.2em', textTransform: 'uppercase' }}>
          waking her up… {veilPct}%
        </div>
      )}
      {phase === 'loader' && <Loader onDone={unlock} heroTitle={heroTitle} heroPanel={heroPanel} />}
      <PromoPopup ready={phase === 'done' && !veil} redeemHere go={{ href: '#commissions', label: 'see the prices →' }} />
      {gateOpen && <AgeGate onPass={() => setPhase('loader')} />}
    </RedeemProvider>
  )
}
