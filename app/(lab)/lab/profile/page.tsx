'use client'
// Profile menu directions (lab only, mock user). Click your discord picture in the bar.
// ?d=1 id card · ?d=2 pull-down · ?d=3 locker. Same menu for the main site and commissions.
import { useEffect, useState } from 'react'
import MascotSlot from '../../../(site)/components/MascotSlot'
import { Shell, setPose, say } from '../commissions/kit'
import './profile.css'

const DIRS = ['id card', 'pull-down', 'locker'] as const
const ME = { name: 'airi_fan', tag: '@airi_fan', pfp: '/images/logo-1024.webp' }
const ORDERS = [
  { id: 'R-0142', what: 'photo set', st: 'in the works', step: 3, of: 6, live: true },
  { id: 'R-0097', what: 'avatar edit', st: 'delivered ♡', step: 6, of: 6, live: false },
]
const ITEMS = [
  { t: 'raffle entry', v: '#142 · ends sunday' },
  { t: 'redeemed codes', v: '1 · discord role' },
]

function Menu({ close }: { close: () => void }) {
  return (
    <div className="pmenu">
      <div className="who"><img src={ME.pfp} alt="" /><div><b>{ME.name}</b><small>signed in with discord</small></div></div>
      <span className="kick">your orders</span>
      <ul className="orders">
        {ORDERS.map((o) => (
          <li key={o.id} className={o.live ? 'cur' : undefined}>
            <a href="#order">
              <span className="oid">{o.id}</span><b>{o.what}</b><em>{o.st}</em>
              <i className="bar"><i style={{ width: `${(o.step / o.of) * 100}%` }} /></i>
            </a>
          </li>
        ))}
      </ul>
      <ul className="misc">{ITEMS.map((i) => <li key={i.t}><span>{i.t}</span><b>{i.v}</b></li>)}</ul>
      <div className="pfoot"><a href="#notifs">notifications</a><button onClick={close}>sign out</button></div>
    </div>
  )
}

/** 1 · id card: the menu drops from your picture on a lanyard and swings; she peeks over the top edge and points at your live order. */
function Card({ open, close }: { open: boolean; close: () => void }) {
  useEffect(() => { if (open) { setPose('reachRow'); say('yours is coming ♡') } else setPose('idle') }, [open])
  return (
    <div className={open ? 'pcard on' : 'pcard'} aria-hidden={!open}>
      <i className="lan" />
      <div className="cardbody">
        <MascotSlot id="p1" w={220} h={200} shot="bust" fade="bottom" className="ppeek" />
        <Menu close={close} />
      </div>
    </div>
  )
}

/** 2 · pull-down: she grabs the nav and drops, dragging the menu down like a blind with her weight. Close: she lets go, it snaps up. */
function Blind({ open, close }: { open: boolean; close: () => void }) {
  useEffect(() => { if (open) { setPose('hangNav'); say('hngh. here') } else setPose('idle') }, [open])
  return (
    <div className={open ? 'pblind on' : 'pblind'} aria-hidden={!open}>
      <Menu close={close} />
      <div className="pull"><i /></div>
      <MascotSlot id="p2" w={200} h={340} shot="full" className="phang" />
    </div>
  )
}

/** 3 · locker: a locker door swings open from the right edge; your orders sit on its shelves. She leans in the doorway. */
function Locker({ open, close }: { open: boolean; close: () => void }) {
  useEffect(() => { if (open) { setPose('leanIn'); say('your stuff ♡') } else setPose('idle') }, [open])
  return (
    <div className={open ? 'plock on' : 'plock'} aria-hidden={!open}>
      <div className="inside"><Menu close={close} /></div>
      <div className="ldoor"><span className="vent" /><span className="vent" /><span className="vent" /><b>{ME.name}</b><i className="lh" /></div>
      <MascotSlot id="p3" w={260} h={400} shot="full" className="plean" />
    </div>
  )
}

export default function ProfileLab() {
  const [d, setD] = useState(0)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const n = +(new URLSearchParams(location.search).get('d') ?? 1) - 1
    if (n >= 0 && n < DIRS.length) setD(n)
    setPose('idle')
  }, [])
  const go = (n: number) => { setOpen(false); setD(n); history.replaceState(null, '', `?d=${n + 1}`) }
  const close = () => setOpen(false)
  return (
    <Shell
      name="profile"
      bar={(flip) => (
        <nav className="cknav glass">
          <span className="logo">reokiy<b> · profile</b></span>
          {DIRS.map((t, i) => <a key={t} href={`?d=${i + 1}`} className={i === d ? 'on' : undefined} onClick={(e) => { e.preventDefault(); go(i) }}>{i + 1} · {t}</a>)}
          <button className="themebtn" onClick={flip} aria-label="switch theme"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5" /></svg></button>
          <button className={open ? 'me on' : 'me'} onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label="your profile">
            <img src={ME.pfp} alt="" /><i className="dot" />
          </button>
        </nav>
      )}
    >
      <section className="pf">
        <div className="pfbg"><span className="kick">mockup</span><b>click your picture ↗</b><p>the same menu lives in the bar of the main site and of commissions.</p></div>
        {d === 0 ? <Card open={open} close={close} /> : d === 1 ? <Blind open={open} close={close} /> : <Locker open={open} close={close} />}
        {open && <button className="scrim" aria-label="close" onClick={close} />}
      </section>
    </Shell>
  )
}
