'use client'
// 404 directions (lab only). ?d=1 lost & found · ?d=2 block party · ?d=3 torn page. The mascot is the real renderer.
import { useEffect, useRef, useState } from 'react'
import MascotSlot from '../../../(site)/components/MascotSlot'
import { Shell, setPose, say } from '../commissions/kit'
import './fourohfour.css'

const DIRS = ['lost & found', 'block party', 'torn page'] as const
const LINKS = [
  { t: 'home', h: '/' },
  { t: 'links', h: '/#links' },
  { t: 'commissions', h: '/#commissions' },
  { t: 'raffles', h: '/#raffles' },
]
const BACK = 'cubic-bezier(.34,1.56,.64,1)'
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/** 1 · lost & found: she combs a giant 404 with a magnifier; the middle 0 is a hole. Click the hole, she digs the way home out of it. */
function Lost() {
  const [dug, setDug] = useState(false)
  useEffect(() => { setPose('magnifier'); say('it was right here…') }, [])
  const dig = async () => {
    if (dug) return
    setPose('digDome')
    say('hold on')
    await sleep(1400)
    setDug(true)
    setPose('holdSign')
    say('found it ♡')
  }
  return (
    <section className="lf">
      <div className="lfnum" aria-label="404">
        <span>4</span>
        <button className={dug ? 'hole dug' : 'hole'} onClick={dig} aria-label="dig in the hole">
          <i />
          {dug && <a className="btnp lfhome" href="/">take me home</a>}
        </button>
        <span>4</span>
      </div>
      <MascotSlot id="f1" w={300} h={440} shot="full" className="lfm" />
      <div className="lftext">
        <span className="kick">lost &amp; found</span>
        <h1>this page wandered off.</h1>
        <p>she’s looking everywhere. you could dig in the hole, or take one of these instead:</p>
        <ul className="tags">{LINKS.map((l, i) => <li key={l.t} style={{ rotate: `${(i % 2 ? 3 : -4) + i}deg` }}><a href={l.h}>{l.t}</a></li>)}</ul>
      </div>
    </section>
  )
}

/** 2 · block party: 4, 0, 4 are heavy blocks that fall in; she lands on the 0 and bounces like the hero letters. Drag a block, she wobbles. */
function Blocks() {
  const refs = useRef<(HTMLDivElement | null)[]>([])
  const slot = useRef<HTMLElement | null>(null)
  useEffect(() => {
    const els = refs.current.filter(Boolean) as HTMLDivElement[]
    els.forEach((el, i) => el.animate(
      [{ transform: `translateY(-120vh) rotate(${(i - 1) * 30}deg)` }, { transform: 'translateY(0) rotate(0)', offset: 0.7 }, { transform: 'translateY(0) scale(1.15,.8)', offset: 0.8 }, { transform: 'none' }],
      { duration: 900, delay: 150 + i * 160, easing: 'cubic-bezier(.55,0,1,.45)', fill: 'backwards' },
    ))
    setPose('sitLogo')
    const t = setTimeout(() => {
      say('nothing here but us blocks')
      els[1]?.animate([{ transform: 'none' }, { transform: 'scale(1.08,.86)' }, { transform: 'scale(.96,1.05)' }, { transform: 'none' }], { duration: 600, easing: BACK })
    }, 1500)
    return () => clearTimeout(t)
  }, [])
  // kicking a block: it squashes, she flails on top of the middle one
  const kick = (i: number) => {
    const el = refs.current[i]
    if (!el) return
    el.animate([{ transform: 'none' }, { transform: `translateX(${i === 0 ? -40 : i === 2 ? 40 : 0}px) rotate(${i === 1 ? 0 : i === 0 ? -14 : 14}deg) scale(1.1,.85)` }, { transform: 'none' }], { duration: 650, easing: BACK })
    if (i === 1) {
      setPose('flail')
      say('hey!!')
      setTimeout(() => setPose('sitLogo'), 1200)
    } else setPose('footFlick')
    setTimeout(() => setPose('sitLogo'), 1300)
  }
  return (
    <section className="bp">
      <div className="bprow">
        {['4', '0', '4'].map((c, i) => (
          <div key={i} className={`blk b${i}`} ref={(el) => { refs.current[i] = el }} onClick={() => kick(i)}>
            {c}
            {i === 1 && <MascotSlot id="f2" w={260} h={380} shot="full" className="bpm" slotRef={slot} />}
          </div>
        ))}
      </div>
      <div className="bptext">
        <h1>404, the page fell over.</h1>
        <p>poke the blocks if you want. or go back:</p>
        <div className="bplinks">{LINKS.map((l) => <a key={l.t} className={l.t === 'home' ? 'btnp' : 'ghost'} href={l.h}>{l.t}</a>)}</div>
      </div>
    </section>
  )
}

/** 3 · torn page: the page is a sheet with a tear across it; she holds the flap open and peeks through. Pull the flap further, she slips. */
function Torn() {
  const [open, setOpen] = useState(0) // 0 closed tear, 1 peeking, 2 ripped
  useEffect(() => {
    const t = setTimeout(() => { setOpen(1); setPose('cheekyCover'); say('psst. wrong page') }, 600)
    return () => clearTimeout(t)
  }, [])
  const rip = () => {
    if (open === 2) return
    setOpen(2)
    setPose('paperPlane')
    say('here, take the way home')
  }
  return (
    <section className={`tp o${open}`}>
      <div className="sheet top">
        <span className="kick">error 404</span>
        <h1>this page<br />got torn out.</h1>
      </div>
      <div className="tear" onClick={rip} role="button" tabIndex={0} aria-label="rip the page open" onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && rip()}>
        <MascotSlot id="f3" w={520} h={520} shot="bust" fade="bottom" className="tpm" />
      </div>
      <div className="sheet bottom">
        <p>whatever was here is gone. pull the tear open, or pick a page:</p>
        <ul className="scraps">{LINKS.map((l, i) => <li key={l.t} style={{ rotate: `${[-3, 2, -1, 4][i]}deg` }}><a href={l.h}>{l.t}</a></li>)}</ul>
      </div>
      {open === 2 && <a className="plane" href="/" aria-label="home">home ✈</a>}
    </section>
  )
}

export default function FourOhFour() {
  const [d, setD] = useState(0)
  useEffect(() => {
    const n = +(new URLSearchParams(location.search).get('d') ?? 1) - 1
    if (n >= 0 && n < DIRS.length) setD(n)
  }, [])
  const go = (n: number) => {
    setD(n)
    history.replaceState(null, '', `?d=${n + 1}`)
  }
  return (
    <Shell
      name="404"
      bar={(flip) => (
        <nav className="cknav glass">
          <span className="logo">reokiy<b> · 404</b></span>
          {DIRS.map((t, i) => <a key={t} href={`?d=${i + 1}`} className={i === d ? 'on' : undefined} onClick={(e) => { e.preventDefault(); go(i) }}>{i + 1} · {t}</a>)}
          <button className="themebtn" onClick={flip} aria-label="switch theme"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5" /></svg></button>
        </nav>
      )}
    >
      <div className="f4" key={d}>{d === 0 ? <Lost /> : d === 1 ? <Blocks /> : <Torn />}</div>
    </Shell>
  )
}
