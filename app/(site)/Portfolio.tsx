'use client'
import { useLayoutEffect, useRef, useState } from 'react'
import AgeGate, { ageRemembered, setAgeCookie } from './components/AgeGate'
import Collabs from './components/Collabs'
import Commissions from './components/Commissions'
import Family from './components/Family'
import Stats from './components/Stats'
import Journey from './components/Journey'
import Links from './components/Links'
import Music from './components/Music'
import Hero, { type HeroLive } from './components/Hero'
import Loader from './components/Loader'
import MascotLayer from './components/MascotLayer'
import Nav from './components/Nav'
import Raffles from './components/Raffles'
import RhythmBreakers from './components/RhythmBreakers'
import TrackingBeacon from '../components/TrackingBeacon'
import { useDiscord } from '../hooks/useDiscord'
import { RedeemProvider } from './components/RedeemPopup'
import PromoPopup from './components/PromoPopup'
import './styles/base.css'

type Phase = 'gate' | 'loader' | 'done'
const DESKTOP = '(min-width:768px) and (hover:hover) and (pointer:fine)'

export default function Portfolio({ gated, images, live }: { gated: boolean; images: string[]; live: HeroLive }) {
  const [phase, setPhase] = useState<Phase>(gated ? 'gate' : 'loader')
  const [gateOpen, setGateOpen] = useState(gated)
  const heroTitle = useRef<HTMLHeadingElement>(null)
  const heroPanel = useRef<HTMLDivElement>(null)
  const discord = useDiscord() // one Lanyard socket for Hero and Links

  // The page starts locked (loader state). The client also honours a remembered age and ?gate.
  useLayoutEffect(() => {
    document.body.classList.add('locked')
    if (location.search.includes('gate')) {
      setPhase('gate')
      setGateOpen(true)
    } else if (gated && ageRemembered()) {
      setPhase('loader')
      setGateOpen(false)
      setAgeCookie() // localStorage said yes but the cookie is gone: restore it so the server skips the gate next time
    }
    return () => document.body.classList.remove('locked')
  }, [gated])

  const unlock = () => {
    document.body.classList.remove('locked')
    setPhase('done')
    setTimeout(() => { const h = document.getElementById('home'); h?.setAttribute('tabindex', '-1'); h?.focus({ preventScroll: true }) }, 0)
  }

  return (
    <RedeemProvider>
      {/* the 3D model starts downloading with the HTML, not after hydration (desktop only, same query as MascotLayer) */}
      <link rel="preload" href="/mascot/serene/airi.glb" as="fetch" crossOrigin="anonymous" media={DESKTOP} />
      <link rel="preload" href="/mascot/serene/mats.json" as="fetch" crossOrigin="anonymous" media={DESKTOP} />
      <TrackingBeacon />
      <div inert={phase !== 'done'}>
        <Nav />
        <main>
          <Hero images={images} live={live} discord={discord} revealed={phase === 'done'} titleRef={heroTitle} panelRef={heroPanel} />
          <Family />
          <Journey />
          <Collabs />
          <Stats />
          <Commissions />
          <Raffles />
          <Music />
          <Links live={live} discord={discord} images={images} />
        </main>
      </div>
      <MascotLayer ready />
      <RhythmBreakers />
      {phase === 'loader' && <Loader onDone={unlock} heroTitle={heroTitle} heroPanel={heroPanel} />}
      <PromoPopup ready={phase === 'done'} redeemHere go={{ href: '#commissions', label: 'see the prices →' }} />
      {gateOpen && <AgeGate onPass={() => setPhase('loader')} />}
    </RedeemProvider>
  )
}
