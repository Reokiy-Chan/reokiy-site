'use client'
// Admin login directions (lab only, fake auth: password "demo" passes). ?d=1 stage door · ?d=2 on air · ?d=3 bouncer.
import { useEffect, useState, type FormEvent } from 'react'
import MascotSlot from '../../../(site)/components/MascotSlot'
import { Shell, setPose, say } from '../commissions/kit'
import './login.css'

const DIRS = ['stage door', 'on air', 'bouncer'] as const
type St = 'idle' | 'typing' | 'wrong' | 'key' | 'ok'
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/** Shared form state + fake check, so every direction only differs in staging. */
function useLogin(on: Record<St, () => void>) {
  const [u, setU] = useState('')
  const [p, setP] = useState('')
  const [st, setSt] = useState<St>('idle')
  const [n, setN] = useState(0) // bumps on every wrong try (restarts shake animations)
  const go = (s: St) => { setSt(s); on[s]() }
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (st === 'ok') return
    await sleep(350)
    if (p === 'demo') go('ok')
    else { setN((x) => x + 1); go('wrong') }
  }
  const key = async () => {
    go('key')
    await sleep(1600)
    go('ok')
  }
  const type = (f: (v: string) => void) => (v: string) => { f(v); if (st !== 'typing' && st !== 'ok') go('typing') }
  return { u, p, setU: type(setU), setP: type(setP), st, n, submit, key }
}

function Fields({ L, cta }: { L: ReturnType<typeof useLogin>; cta: string }) {
  return (
    <form className="lgform" onSubmit={L.submit}>
      <label><span>username</span><input value={L.u} onChange={(e) => L.setU(e.target.value)} placeholder="root" autoComplete="username" /></label>
      <label><span>password</span><input type="password" value={L.p} onChange={(e) => L.setP(e.target.value)} placeholder="demo" autoComplete="current-password" /></label>
      <button className="btnp" type="submit">{cta}</button>
      <button className="lgkey" type="button" onClick={L.key}>use my security key</button>
      {L.st === 'wrong' && <span className="lgerr" role="alert" key={L.n}>nope. try again</span>}
    </form>
  )
}

/** 1 · stage door: a dressing-room door with a peephole; she peeks through it. Wrong: she slams the hatch. Right: the door swings open onto the console. */
function Door() {
  const L = useLogin({
    idle: () => { setPose('stareTry'); say('who’s there?') },
    typing: () => setPose('leanIn'),
    wrong: () => { setPose('flail'); say('not on my list') },
    key: () => { setPose('reachRow'); say('show me the key') },
    ok: () => { setPose('waveHero'); say('come in ♡') },
  })
  useEffect(() => { setPose('stareTry'); say('who’s there?') }, [])
  return (
    <section className={`dr s-${L.st}`}>
      <div className="door" key={L.st === 'wrong' ? L.n : 'd'}>
        <div className="star">★</div>
        <div className="plate">reokiy<small>dressing room · staff only</small></div>
        <div className="hatch"><MascotSlot id="l1" w={210} h={210} shot="face" className="lpeek" /></div>
        <Fields L={L} cta="knock knock" />
        <div className="knob" />
      </div>
      <div className="behind"><span className="kick">backstage</span><b>console</b></div>
    </section>
  )
}

/** 2 · on air: a studio wall with an unlit ON AIR sign; the form is a lanyard badge. She stamps it on the way in; the sign lights up. */
function OnAir() {
  const L = useLogin({
    idle: () => { setPose('idle') },
    typing: () => setPose('readTag'),
    wrong: () => { setPose('slamDrawer'); say('badge rejected') },
    key: () => { setPose('crank'); say('scanning…') },
    ok: () => { setPose('staple'); say('you’re on ♡') },
  })
  useEffect(() => { setPose('idle'); say('no badge, no studio') }, [])
  return (
    <section className={`oa s-${L.st}`}>
      <div className="onair"><i />on air</div>
      <div className="lanyard" key={L.st === 'wrong' ? L.n : 'b'}>
        <div className="strap" />
        <div className="badge">
          <div className="bhead"><span>staff pass</span><b>{L.u || 'your name'}</b></div>
          <Fields L={L} cta="print my pass" />
          {L.st === 'ok' && <div className="stamp">approved</div>}
        </div>
      </div>
      <MascotSlot id="l2" w={320} h={470} shot="full" className="lbody" />
    </section>
  )
}

/** 3 · bouncer: velvet rope, she holds the clipboard. She checks your name on it; wrong, she crosses the rope back; right, she unhooks it. */
function Bouncer() {
  const L = useLogin({
    idle: () => { setPose('holdSign') },
    typing: () => setPose('readTag'),
    wrong: () => { setPose('kickCrank'); say('you’re not on the list') },
    key: () => { setPose('magnifier'); say('let me see that key') },
    ok: () => { setPose('footFlick'); say('right this way ♡') },
  })
  useEffect(() => { setPose('holdSign'); say('name?') }, [])
  return (
    <section className={`bo s-${L.st}`}>
      <div className="club"><span className="kick">tonight</span><b>the console</b><small>staff only · no plus ones</small></div>
      <div className="rope"><i className="post l" /><i className="velvet" /><i className="post r" /></div>
      <div className="clip" key={L.st === 'wrong' ? L.n : 'c'}>
        <div className="clipboard"><span className="kick">guest list</span><Fields L={L} cta="i’m on the list" /></div>
      </div>
      <MascotSlot id="l3" w={330} h={480} shot="full" className="lbody" />
    </section>
  )
}

export default function LoginLab() {
  const [d, setD] = useState(0)
  useEffect(() => {
    const n = +(new URLSearchParams(location.search).get('d') ?? 1) - 1
    if (n >= 0 && n < DIRS.length) setD(n)
  }, [])
  const go = (n: number) => { setD(n); history.replaceState(null, '', `?d=${n + 1}`) }
  return (
    <Shell
      name="login"
      bar={(flip) => (
        <nav className="cknav glass">
          <span className="logo">reokiy<b> · admin login</b></span>
          {DIRS.map((t, i) => <a key={t} href={`?d=${i + 1}`} className={i === d ? 'on' : undefined} onClick={(e) => { e.preventDefault(); go(i) }}>{i + 1} · {t}</a>)}
          <button className="themebtn" onClick={flip} aria-label="switch theme"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5" /></svg></button>
        </nav>
      )}
    >
      <div className="lg" key={d}>{d === 0 ? <Door /> : d === 1 ? <OnAir /> : <Bouncer />}</div>
    </Shell>
  )
}
