'use client'
import { useLayoutEffect, useRef, useState } from 'react'
import AgeGate, { ageRemembered } from './components/AgeGate'
import Collabs from './components/Collabs'
import Commissions from './components/Commissions'
import Family from './components/Family'
import Stats from './components/Stats'
import Journey from './components/Journey'
import Links from './components/Links'
import Music from './components/Music'
import Hero, { type HeroLive } from './components/Hero'
import Loader from './components/Loader'
import Nav from './components/Nav'
import Raffles from './components/Raffles'
import RhythmBreakers from './components/RhythmBreakers'
import { RedeemProvider } from './components/RedeemPopup'
import './styles/base.css'

type Phase = 'gate' | 'loader' | 'done'

export default function Portfolio({ gated, images, live }: { gated: boolean; images: string[]; live: HeroLive }) {
  const [phase, setPhase] = useState<Phase>(gated ? 'gate' : 'loader')
  const [gateOpen, setGateOpen] = useState(gated)
  const heroTitle = useRef<HTMLHeadingElement>(null)
  const heroPanel = useRef<HTMLDivElement>(null)

  // The page starts locked (loader state). The client also honours a remembered age and ?gate.
  useLayoutEffect(() => {
    document.body.classList.add('locked')
    if (location.search.includes('gate')) {
      setPhase('gate')
      setGateOpen(true)
    } else if (gated && ageRemembered()) {
      setPhase('loader')
      setGateOpen(false)
    }
    return () => document.body.classList.remove('locked')
  }, [gated])

  const unlock = () => {
    document.body.classList.remove('locked')
    setPhase('done')
  }

  return (
    <RedeemProvider>
      <Nav />
      <Hero images={images} live={live} revealed={phase === 'done'} titleRef={heroTitle} panelRef={heroPanel} />
      <Family />
      <Journey />
      <Collabs />
      <Stats />
      <Commissions />
      <Raffles />
      <Music />
      <Links live={live} />
      <RhythmBreakers />
      {phase === 'loader' && <Loader onDone={unlock} heroTitle={heroTitle} heroPanel={heroPanel} />}
      {gateOpen && <AgeGate onPass={() => setPhase('loader')} />}
    </RedeemProvider>
  )
}
