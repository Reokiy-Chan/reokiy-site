'use client'
// Admin login · on air. A studio wall with an unlit ON AIR sign; the form is a staff pass on a lanyard.
// Password: POST /api/admin/auth (may answer needsSetup → first-day pass sets a password).
// Security key: /api/admin/webauthn/login/options + /verify. On success she stamps the pass and the sign lights up.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import MascotLayer from '../../../(site)/components/MascotLayer'
import MascotSlot from '../../../(site)/components/MascotSlot'
import { setPose } from '../../../(site)/mascot/director'
import { say } from '../../../(site)/mascot/bubble'
import { getLoad, onLoad, type MascotLoad } from '../../../(site)/mascot/progress'
import LoginLoader from './LoginLoader'
import { safeAdminNext } from '@/app/lib/adminNext'
import '../../../(site)/styles/base.css'
import './login.css'

type St = 'idle' | 'typing' | 'busy' | 'wrong' | 'key' | 'setup' | 'ok'
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
const afterLogin = () => safeAdminNext(new URLSearchParams(location.search).get('next')) ?? '/admin'

const ACT: Partial<Record<St, () => void>> = {
  typing: () => setPose('readTag'),
  wrong: () => { setPose('slamDrawer'); say('badge rejected') },
  key: () => { setPose('crank'); say('scanning…') },
  setup: () => { setPose('waveHero'); say('first day? pick a password') },
  ok: () => { setPose('staple'); say('you’re on ♡') },
}

export default function AdminLogin() {
  const [u, setU] = useState('')
  const [p, setP] = useState('')
  const [p2, setP2] = useState('')
  const [st, setSt] = useState<St>('idle')
  const [err, setErr] = useState('')
  const [n, setN] = useState(0) // bumps on every failure, restarts the shake
  const [who, setWho] = useState('')
  const [pw, setPw] = useState(false) // a password field has the focus
  const [load, setLoad] = useState<MascotLoad>(() => getLoad())
  const pass = useRef<HTMLDivElement>(null)
  const fresh = useRef<HTMLInputElement>(null)
  // shake the pass without remounting it, so the focused field keeps focus
  const shake = () => { setN((x) => x + 1); pass.current?.animate({ translate: ['0', '-14px', '12px', '-8px', '5px', '0'] }, { duration: 500 }) }

  useEffect(() => {
    document.body.classList.remove('locked')
    setPose('idle')
    const t = setTimeout(() => say('no badge, no studio', { ms: 2600 }), 900)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => onLoad(setLoad), [])

  // while a password is being typed she looks away (hands up, head turned); she is back when the field is empty or loses focus
  const hiding = pw && (p.length > 0 || p2.length > 0)
  useEffect(() => {
    if (st !== 'typing' && st !== 'idle') return
    if (hiding) { setPose('blush'); say('i’m not looking!', { ms: 1800 }) }
    else if (st === 'typing') setPose(u || p || p2 ? 'readTag' : 'idle')
  }, [hiding, st, u, p, p2])

  const go = (s: St) => { setSt(s); ACT[s]?.() }
  const fail = (msg: string) => { setErr(msg); shake(); go('wrong') }
  const done = async () => { go('ok'); await sleep(1500); location.replace(afterLogin()) }
  const typed = (f: (v: string) => void) => (v: string) => {
    f(v); setErr('')
    if (st === 'idle' || st === 'wrong') go('typing')
  }

  const login = async (e: FormEvent) => {
    e.preventDefault()
    if (st === 'busy' || st === 'ok' || st === 'key') return
    setSt('busy'); setErr('')
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: u.trim() || 'root', password: p, method: 'password' }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) return fail(String(data.error ?? 'invalid credentials').toLowerCase())
      if (data.needsSetup) { setWho(data.name ?? u); setP(''); return go('setup') }
      done()
    } catch { fail('connection error') }
  }

  const setup = async (e: FormEvent) => {
    e.preventDefault()
    if (st === 'busy' || st === 'ok') return
    if (p.length < 6) { setErr('at least 6 characters'); return shake() }
    if (p !== p2) { setErr('they don’t match'); return shake() }
    setSt('busy'); setErr('')
    try {
      const r = await fetch('/api/admin/auth/setup', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'password', password: p }),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) { setErr(String(d.error ?? 'setup failed').toLowerCase()); shake(); return setSt('setup') }
      done()
    } catch { setErr('connection error'); setSt('setup') }
  }

  const key = async () => {
    if (!u.trim()) { setErr('your username first'); return shake() }
    go('key'); setErr('')
    try {
      const { startAuthentication } = await import('@simplewebauthn/browser')
      const o = await fetch('/api/admin/webauthn/login/options', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: u.trim().toLowerCase() }),
      })
      if (!o.ok) throw new Error('no key on file for that name')
      const { _token, ...options } = await o.json()
      const assertion = await startAuthentication({ optionsJSON: options })
      const v = await fetch('/api/admin/webauthn/login/verify', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...assertion, _token }),
      })
      const data = await v.json().catch(() => ({}))
      if (!v.ok) throw new Error(data.error ?? 'verification failed')
      done()
    } catch (e) {
      const m = (e as Error).message
      fail(/cancel|NotAllowed|timed out/i.test(m) ? 'cancelled. press the flipper when it blinks' : m.toLowerCase())
    }
  }

  // the bar: fills while the 3D studio loads, sweeps while a sign-in is checked, completes when she stamps the pass
  const warming = load.state === 'pending' || load.state === 'loading'
  const mode = st === 'ok' ? 'done' : st === 'busy' || st === 'key' ? 'sweep' : warming ? 'warm' : 'off'
  const loadText = st === 'ok' ? 'opening the studio…' : st === 'busy' ? 'checking your pass…' : st === 'key' ? 'waiting for your key…' : warming ? 'warming up the studio…' : ''

  const first = !!who
  useEffect(() => { if (first) fresh.current?.focus() }, [first])
  return (
    <main id="lg" className={`s-${st}`}>
      <LoginLoader />
      <div className="lgload" data-mode={mode} role="progressbar" aria-label={loadText || undefined} aria-hidden={mode === 'off'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={mode === 'warm' ? Math.round(load.pct) : mode === 'done' ? 100 : undefined}><i style={mode === 'warm' ? { width: `${Math.max(6, load.pct)}%` } : undefined} /></div>
      {loadText && <span className="lgloadtxt" aria-live="polite">{loadText}</span>}
      <a className="lglogo" href="/">reokiy</a>
      <div className="onair" aria-hidden="true"><i />on air</div>
      <div className="stage">
        <div className="lanyard" ref={pass}>
          <div className="strap" />
          <div className="badge">
            <div className="bhead">
              <span>{first ? 'first day' : 'staff pass'}</span>
              <b>{(first ? who : u) || 'your name'}</b>
            </div>
            {first ? (
              <form className="lgform" onSubmit={setup}>
                <label><span>new password</span><input type="password" value={p} onChange={(e) => typed(setP)(e.target.value)} onFocus={() => setPw(true)} onBlur={() => setPw(false)} autoComplete="new-password" ref={fresh} /></label>
                <label><span>once more</span><input type="password" value={p2} onChange={(e) => typed(setP2)(e.target.value)} onFocus={() => setPw(true)} onBlur={() => setPw(false)} autoComplete="new-password" /></label>
                <button className="btnp" type="submit" disabled={st === 'busy'}>{st === 'busy' ? 'printing…' : 'print my pass'}</button>
              </form>
            ) : (
              <form className="lgform" onSubmit={login}>
                <label><span>username</span><input value={u} onChange={(e) => typed(setU)(e.target.value)} placeholder="root" autoComplete="username" /></label>
                <label><span>password</span><input type="password" value={p} onChange={(e) => typed(setP)(e.target.value)} onFocus={() => setPw(true)} onBlur={() => setPw(false)} autoComplete="current-password" /></label>
                <button className="btnp" type="submit" disabled={st === 'busy' || st === 'key' || !p}>{st === 'busy' ? 'checking…' : 'let me in'}</button>
                <button className="lgkey" type="button" onClick={key} disabled={st === 'key' || st === 'busy'}>
                  {st === 'key' ? 'waiting for your key…' : 'use my security key'}
                </button>
                {st === 'key' && <small className="lghint">flipper: apps › usb › u2f, then press the center button when it blinks</small>}
              </form>
            )}
            {err && <span className="lgerr" role="alert" key={n}>{err}</span>}
            {st === 'ok' && <div className="stamp">approved</div>}
          </div>
        </div>
        <MascotSlot id="lgm" w={400} h={590} shot="full" className="lgm" />
      </div>
      <MascotLayer ready />
    </main>
  )
}
