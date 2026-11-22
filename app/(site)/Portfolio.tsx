'use client'
import { useLayoutEffect, useRef, useState } from 'react'
import AgeGate, { ageRemembered } from './components/AgeGate'
import Loader from './components/Loader'
import Nav from './components/Nav'
import './styles/base.css'

/** Section shells carry the mockup's heights; later tasks fill them in. */
const SECTIONS: [string, string, string?][] = [
  ['home', '100vh'],
  ['avatars', '100vh'],
  ['journey', '700vh'],
  ['collabs', '420vh'],
  ['stats', '560vh'],
  ['commissions', '100vh', '760px'],
  ['raffles', '100vh', '760px'],
  ['music', '100vh', '760px'],
  ['links', '100vh'],
]

type Phase = 'gate' | 'loader' | 'done'

export default function Portfolio({ gated }: { gated: boolean }) {
  const [phase, setPhase] = useState<Phase>(gated ? 'gate' : 'loader')
  const [gateOpen, setGateOpen] = useState(gated)
  const home = useRef<HTMLElement>(null)
  // Task 4 points this at #htitle; until then the loader fades its word out instead.
  const heroTitle = useRef<HTMLElement>(null)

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
    <>
      <Nav />
      {SECTIONS.map(([id, h, min]) => (
        <section key={id} id={id} ref={id === 'home' ? home : undefined} style={{ height: h, minHeight: min }} />
      ))}
      {phase === 'loader' && <Loader onDone={unlock} heroTitle={heroTitle} heroPanel={home} />}
      {gateOpen && <AgeGate onPass={() => setPhase('loader')} />}
    </>
  )
}
