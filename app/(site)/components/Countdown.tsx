'use client'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { confetti, dust, reducedMotion, wait } from '../lib/motion'
import { bindBall, collideBalls, jelly, kickSprings, makeBall, measureSprings, stepBall, stepSprings, type Ball, type Spring } from '../lib/physics'
import { useMockupMode } from '../lib/useMockupMode'
import { inLab, type Pose } from '../mascot/director'
import type { Kind, ShadowRig } from '../mascot/shadow'
import '../styles/sections/cd.css'

// Launch countdown. We stand inside a dark room with our back to a wide open door: the light comes in along the
// floor from behind us and only her shadow (and, if you find them, her friends' shadows) is thrown ahead of us.
// Mockup: docs/mockups/countdown/index.html. Gated by NEXT_PUBLIC_COUNTDOWN_END (see app/(site)/page.tsx).

type Props = {
  /** end of the countdown, ms since epoch */
  end: number
  /** server clock at render, so a wrong client clock does not open the door early */
  now: number
  /** "come in ♡": hand over to the age gate / loader */
  onEnter: () => void
}

const TITLE = 'reokiy · opening soon'
const KICK = 'something is getting ready behind you · opening in'
const MOBILE = '(max-width: 767px)'
const S = 64 // ball size
const MAX_BALLS = 12 // past this the oldest one pops
const LINES = ['…someone is behind you', 'she keeps checking the clock', 'do not let the light out', 'do not turn around. she is shy', 'a little more…', 'she has been practising this entrance for weeks']
/** the crew: offset (% of the spill), width and height factors, silhouette */
const CREW: { x: number; w: number; h: number; k: Exclude<Kind, 'her'>; say: string; pose: Pose }[] = [
  { x: -26, w: 0.8, h: 1.08, k: 'cat', say: 'a second shadow? ♡', pose: 'stareTry' },
  { x: 24, w: 0.62, h: 0.92, k: 'bunny', say: 'the whole crew is behind you', pose: 'holdCup' },
  { x: -44, w: 0.52, h: 0.7, k: 'chibi', say: 'there are more of them…', pose: 'waveGlass' },
  { x: 42, w: 0.66, h: 1.22, k: 'tall', say: 'okay that is a lot of shadows', pose: 'idle' },
  { x: 11, w: 0.5, h: 0.78, k: 'fox', say: 'one more squeezes in. scoot over', pose: 'outOfBreath' },
]
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']
const BALLS: Record<string, string> = {
  heart: '<svg viewBox="0 0 24 24"><path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11z"/></svg>',
  paw: '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="16" rx="5" ry="4"/><circle cx="6" cy="10" r="2.2"/><circle cx="10" cy="6.5" r="2.2"/><circle cx="14" cy="6.5" r="2.2"/><circle cx="18" cy="10" r="2.2"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 21l1.6-7L2 9.2l7.1-.6z"/></svg>',
  moon: '',
}
const KINDS = ['heart', 'paw', 'star']
const pad = (n: number, l = 2) => String(n).padStart(l, '0')

function split(left: number) {
  const s = Math.floor(left / 1000)
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 }
}

/** A quiet way in for people who hold the early-access key: a small link in the corner opens a password field. */
function EarlyKey() {
  const [open, setOpen] = useState(false)
  const [pw, setPw] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const go = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pw || busy) return
    setBusy(true); setMsg('')
    const r = await fetch('/api/preview', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: pw }) }).then(async (x) => ({ s: x.status, j: await x.json().catch(() => ({})) })).catch(() => ({ s: 0, j: {} as { error?: string } }))
    setBusy(false)
    if (r.s === 200) return location.replace(location.pathname)
    setMsg(r.s === 429 ? 'too many tries, wait a while' : r.s === 404 ? '' : 'not that one')
    if (r.s === 404) setOpen(false)
  }
  return (
    <div className="earlykey">
      {!open ? <button type="button" onClick={() => setOpen(true)}>have a key?</button> : (
        <form onSubmit={go}>
          <input type="password" autoFocus autoComplete="off" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="the long one" aria-label="early access key" />
          <button disabled={busy || !pw}>{busy ? '…' : 'enter'}</button>
          {msg && <small role="status">{msg}</small>}
        </form>
      )}
    </div>
  )
}

/** The digits. Re-renders four times a second on its own so the room around it does not. */
function Clock({ end, now, onSecond }: { end: number; now: number; onSecond: (left: number) => void }) {
  const [t, setT] = useState(now)
  const skew = useRef(0)
  const box = useRef<HTMLDivElement>(null)
  const prev = useRef<Record<string, string>>({})
  const cb = useRef(onSecond)
  useLayoutEffect(() => { cb.current = onSecond })
  useEffect(() => {
    // server time at render + the monotonic time since: changing the system clock cannot move it
    const p0 = performance.now()
    const f = () => setT(now + (performance.now() - p0))
    f()
    const id = setInterval(f, 250)
    return () => clearInterval(id)
  }, [now])
  const left = Math.max(0, end - t)
  const v = split(left)
  const txt = { d: pad(v.d, Math.max(2, String(v.d).length)), h: pad(v.h), m: pad(v.m), s: pad(v.s) }
  const sec = Math.ceil(left / 1000)
  useEffect(() => { cb.current(left) }, [sec]) // eslint-disable-line react-hooks/exhaustive-deps
  // the digit that changed hops and squashes
  useLayoutEffect(() => {
    const p = prev.current
    if (box.current && !reducedMotion()) for (const k of ['d', 'h', 'm', 's'] as const) {
      if (p[k] === undefined || p[k] === txt[k]) continue
      box.current.querySelectorAll<HTMLElement>(`[data-u="${k}"] b`).forEach((b, i) => {
        if (p[k]?.[i] !== txt[k][i]) b.animate([{ transform: 'translateY(-.18em) scale(1.12,.86)' }, { transform: 'scale(.94,1.06)', offset: 0.6 }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.34,1.56,.64,1)' })
      })
    }
    prev.current = { ...txt }
  })
  const units: [keyof typeof txt, string][] = [['d', 'days'], ['h', 'hours'], ['m', 'minutes'], ['s', 'seconds']]
  return (
    <div className="t" role="timer" aria-live="off" ref={box} aria-label="time until opening">
      <span className="sr">{`${v.d} days ${v.h} hours ${v.m} minutes ${v.s} seconds left`}</span>
      {units.map(([k, label], i) => (
        <div className="ut" key={k} aria-hidden="true">
          {i > 0 && <span className="col jl">:</span>}
          <div className="u">
            <div className="n" data-u={k}>{[...txt[k]].map((c, j) => <b key={j} className="jl">{c}</b>)}</div>
            <small>{label}</small>
          </div>
        </div>
      ))}
    </div>
  )
}

export default function Countdown({ end, now, onEnter }: Props) {
  const root = useRef<HTMLElement>(null)
  const mockup = useMockupMode()
  const [open, setOpen] = useState(false)
  /** set by the room effect; Clock calls it every second */
  const second = useRef<(left: number) => void>(() => {})
  const enter = useRef<() => void>(() => {})
  const onEnterRef = useRef(onEnter)
  useLayoutEffect(() => { onEnterRef.current = onEnter })

  useEffect(() => {
    const R = root.current!
    const $ = <T extends Element = HTMLElement>(s: string) => R.querySelector<T & HTMLElement>(s)!
    const rm = reducedMotion()
    const mq = matchMedia(MOBILE)
    const full = () => !rm && !mq.matches // gags and the pose system: desktop, motion allowed
    const css = (k: string, v: string) => R.style.setProperty(k, v)
    const fx = $('.fx'), sayEl = $('.say'), sh = $('#cdsh'), spill = $('.spill'), hand = $('.hand'), patc = $('.patc')
    let alive = true, opened = false, busy = false, armed = false
    const timers = new Set<ReturnType<typeof setTimeout>>()
    const later = (ms: number, f: () => void) => { const id = setTimeout(() => { timers.delete(id); if (alive) f() }, ms); timers.add(id) }
    const nap = (ms: number) => new Promise<void>((r) => later(ms, r))
    const offs: (() => void)[] = []
    const on = (t: EventTarget, k: string, f: (e: never) => void, o?: AddEventListenerOptions) => {
      t.addEventListener(k, f as EventListener, o); offs.push(() => t.removeEventListener(k, f as EventListener, o))
    }

    // ---------- glitch: the room starts broken and fixes itself as zero gets closer (1 = a week or more, 0 = open) ----------
    let G = 0
    const GL = 'ᚠᚢᚦᚱᚲᛉᛟ⌬⍜☍⚶◬⟁⧖ʘ⨂ꙮ∴⊘'
    const scramble = (t: string, k: number) => [...t].map((c) => (c !== ' ' && c !== '♡' && Math.random() < k ? GL[Math.floor(Math.random() * GL.length)] : c)).join('')

    // ---------- speech bubble: anchored next to her head, right of it (left if there is no room), always under the digits ----------
    const head = $('#cdsh b')
    /** her head in room px: from the real shadow when it is up, else from the CSS silhouette */
    const anchor = (): [number, number] => {
      const hr = R.getBoundingClientRect()
      const real = R.classList.contains('has-real') ? sh.querySelector('.real') : null
      if (real) { const r = real.getBoundingClientRect(); return [r.left + r.width * 0.5 - hr.left, r.top + r.height * 0.12 - hr.top] }
      const r = head.getBoundingClientRect()
      return [r.left + r.width / 2 - hr.left, r.top - hr.top]
    }
    const placeSay = () => {
      if (!sayEl.classList.contains('on')) return
      const [ax, ay] = anchor()
      const W = R.clientWidth, Hh = R.clientHeight, w = sayEl.offsetWidth, h = sayEl.offsetHeight
      const minY = $('.t').getBoundingClientRect().bottom - R.getBoundingClientRect().top + 16
      let x = ax + 56, left = false
      if (x + w > W - 16) { x = ax - 56 - w; left = true }
      x = Math.max(16, Math.min(W - 16 - w, x))
      const y = Math.max(minY, Math.min(Hh - h - 16, ay - h * 0.5))
      sayEl.style.transform = `translate(${x.toFixed(0)}px,${y.toFixed(0)}px)`
      sayEl.classList.toggle('left', left)
    }
    let sayT: ReturnType<typeof setTimeout> | undefined
    let sayRun = 0
    const say = (t: string, ms = 3200) => {
      const run = ++sayRun
      sayEl.textContent = t
      sayEl.classList.remove('on'); void sayEl.offsetWidth; sayEl.classList.add('on')
      placeSay()
      clearTimeout(sayT); sayT = setTimeout(() => sayEl.classList.remove('on'), ms)
      // her dialogue is written in nonsense symbols: each letter has its own threshold and only decodes as zero gets closer
      if (!rm && G > 0.02) {
        const rs = [...t].map(() => Math.random()), th = Math.pow(1 - G, 1.3)
        const f = () => {
          if (run !== sayRun || !sayEl.classList.contains('on')) return
          sayEl.textContent = [...t].map((ch, i) => (ch === ' ' || ch === '♡' || rs[i] < th ? ch : GL[Math.floor(Math.random() * GL.length)])).join('')
          later(130, f)
        }
        f()
      }
    }
    const shake = (n = 1) => {
      if (rm) return
      R.animate([{ translate: '0 0' }, { translate: `${-8 * n}px ${3 * n}px` }, { translate: `${7 * n}px ${-2 * n}px` }, { translate: `${-4 * n}px 0` }, { translate: `${2 * n}px 0` }, { translate: '0 0' }], { duration: 480 })
    }
    const puff = (x: number, y: number, n = 9) => { if (!rm) dust(fx, x, y, n) }

    // ---------- tiny synth, only once you have touched the page (autoplay rules) ----------
    let ac: AudioContext | null = null
    const audio = () => { if (!armed || rm) return null; try { ac ??= new AudioContext() } catch { return null } return ac }
    const thump = (f = 58, g = 0.22, at = 0) => {
      const a = audio(); if (!a) return
      const o = a.createOscillator(), v = a.createGain(), t0 = a.currentTime + at
      o.frequency.setValueAtTime(f, t0); o.frequency.exponentialRampToValueAtTime(f * 0.5, t0 + 0.16)
      v.gain.setValueAtTime(g, t0); v.gain.exponentialRampToValueAtTime(0.001, t0 + 0.2)
      o.connect(v).connect(a.destination); o.start(t0); o.stop(t0 + 0.22)
    }
    const snare = (g = 0.06) => {
      const a = audio(); if (!a) return
      const b = a.createBuffer(1, a.sampleRate * 0.06, a.sampleRate), d = b.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length)
      const s = a.createBufferSource(), f = a.createBiquadFilter(), v = a.createGain()
      s.buffer = b; f.type = 'highpass'; f.frequency.value = 1800; v.gain.value = g
      s.connect(f).connect(v).connect(a.destination); s.start()
    }
    const chime = () => {
      const a = audio(); if (!a) return
      ;[523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        const o = a.createOscillator(), v = a.createGain(), t0 = a.currentTime + i * 0.09
        o.type = 'triangle'; o.frequency.value = f
        v.gain.setValueAtTime(0.0001, t0); v.gain.exponentialRampToValueAtTime(0.12, t0 + 0.02); v.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9)
        o.connect(v).connect(a.destination); o.start(t0); o.stop(t0 + 1)
      })
    }

    // ---------- tab title + console ----------
    const oldTitle = document.title
    document.title = TITLE
    // the metadata title streams in after hydration and would put the old one back
    later(1200, () => { if (!opened && !document.hidden) document.title = TITLE })
    on(document, 'visibilitychange', () => {
      if (opened) return
      if (document.hidden) document.title = 'she is waiting for you… ♡'
      else { document.title = 'you came back ♡'; later(2500, () => { if (!opened) document.title = TITLE }) ; if (full()) later(400, () => say('oh! you came back ♡', 2600)) }
    })
    console.log('%c  ( o.o)  \n  /|  |\\   psst.\n   |__|    the shadow behind you is shy.', 'color:#f0a0b8;font:700 13px monospace')
    console.log('%cthings she will not tell you about: the moon, the poster, the light behind you, a very old cheat code, and typing words like "crew", "boo" or "ball" ♡', 'color:#fde8ef;font:12px sans-serif')

    // ---------- door ----------
    let base = 58
    const setDoor = (d: number) => css('--gw', Math.min(100, 80 + (d - 58) * 1.04) + '%')
    setDoor(base)

    // ---------- reduced motion: the plain countdown, nothing else ----------
    second.current = (left: number) => {
      if (left <= 0 && !opened) openDoor()
      else if (!opened) tick(left)
    }
    enter.current = () => {
      say('welcome in ♡', 2000)
      if (rm) { onEnterRef.current(); return }
      R.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 520, easing: 'ease-in', fill: 'forwards' }).finished.then(() => onEnterRef.current(), () => onEnterRef.current())
    }

    // ---------- the pose: how she stands behind you. the floor shadow is the same pose, stretched ----------
    const P = { sway: 0, lean: 0, hop: 0, peek: 0, tilt: 0, slump: 0, melt: 0 }
    const applyPose = () => {
      const sw = P.sway + P.lean
      css('--sx', (sw * 1.4).toFixed(1) + 'px')
      css('--sk', (-sw * 0.5 + P.tilt * 1.6).toFixed(2))
      css('--sy', Math.max(0.2, 1 - P.peek * 0.45 + P.hop / 260 - P.slump * 0.22 - P.melt * 0.55).toFixed(3))
      css('--sw', (1 + P.melt * 0.7 + P.slump * 0.08).toFixed(3))
    }
    type Key = keyof typeof P
    const tween = (key: Key, to: number, ms = 380, ease = (x: number) => x * x * (3 - 2 * x)) => new Promise<void>((res) => {
      const from = P[key], s0 = performance.now()
      const f = (n: number) => { if (!alive) return res(); const x = Math.min(1, (n - s0) / ms); P[key] = from + (to - from) * ease(x); if (x < 1) requestAnimationFrame(f); else res() }
      requestAnimationFrame(f)
    })
    const boing = (x: number) => 1 - Math.pow(1 - x, 3) * Math.cos(x * 9)
    const hop = async (h = 30) => { await tween('hop', h, 180); await tween('hop', 0, 320, boing) }

    // ---------- the crew of shadows (easter egg) ----------
    type Mate = { el: HTMLElement; ph: number; f: number; k: Exclude<Kind, 'her'>; x: number }
    const crew: Mate[] = []
    // ---------- real shadows: the mascot's own model, drawn from the light (desktop + WebGL only) ----------
    let rig: ShadowRig | null = null
    const poseT: Partial<Record<string, ReturnType<typeof setTimeout>>> = {}
    const rest = (k: Kind | 'all') => {
      if (!rig) return
      if (k === 'her' || k === 'all') rig.setPose('her', 'idle')
      for (const m of crew) if (k === 'all' || k === m.k) rig.setPose(m.k, CREW.find((c) => c.k === m.k)!.pose)
    }
    /** her pose (or everyone's) in the real shadow; back to rest after `ms` */
    const pose = (k: Kind | 'all', p: Pose, ms = 0) => {
      if (!rig || opened) return
      rig.setPose(k, p)
      clearTimeout(poseT[k])
      if (ms) poseT[k] = setTimeout(() => { if (alive && !opened) rest(k) }, ms)
    }
    const attachReal = (el: HTMLElement, kind: Kind, x = 0) => {
      const f = rig?.figure(kind)
      if (!f) return
      const w = document.createElement('div')
      w.className = 'real'
      f.sharp.className = 'rs'; f.soft.className = 'rb'
      w.append(f.soft, f.sharp)
      if (kind === 'her') for (const [l, t] of [[0, 0], [100, 0], [100, 100], [0, 100]]) { const m = document.createElement('i'); m.className = 'mk'; m.style.left = l + '%'; m.style.top = t + '%'; w.appendChild(m) }
      el.appendChild(w)
      if (kind !== 'her') {
        el.style.cssText = `margin-left:calc(-7.5% + ${x}%);width:15%;height:${92 * (0.94 + Math.random() * 0.12)}%`
        rig!.setPose(kind, CREW.find((c) => c.k === kind)!.pose)
      }
    }
    const addShadow = () => {
      if (opened || crew.length >= CREW.length) { if (crew.length >= CREW.length) say('no more room. the door is as wide as it goes ♡', 2600); return }
      const d = CREW[crew.length]
      const el = document.createElement('div')
      el.className = 'shadow x'
      el.dataset.k = d.k
      el.innerHTML = '<i></i><b></b><u></u><u></u><s></s><em></em>'
      el.style.cssText = `margin-left:calc(-7.5% + ${d.x}%);width:${15 * d.w}%;height:${92 * d.h}%`
      spill.appendChild(el)
      crew.push({ el, ph: Math.random() * 6, f: 0.7 + Math.random() * 0.6, k: d.k, x: d.x })
      if (rig) attachReal(el, d.k, d.x)
      base += 6; setDoor(base) // the door creaks wider so the light reaches all of them
      if (!rm) {
        el.animate([{ scale: '1 .1', opacity: 0 }, { scale: '1.25 .8', opacity: 1, offset: 0.45 }, { scale: '.9 1.15', offset: 0.7 }, { scale: '1 1' }], { duration: 700, easing: 'cubic-bezier(.34,1.56,.64,1)' })
        const r = el.getBoundingClientRect(), hr = R.getBoundingClientRect()
        puff(r.left + r.width / 2 - hr.left, hr.height - 30, 7)
        hop(18)
      }
      say(d.say, 3000)
      if (crew.length === CREW.length) later(3200, () => say('everyone is here. now we wait together ♡', 3200))
    }

    // ---------- doodles under the torch, moon, poster ----------
    const torchMove = (e: PointerEvent) => { css('--mx', e.clientX + 'px'); css('--my', e.clientY + 'px') }

    // ---------- the countdown ticks ----------
    let final = false
    function tick(left: number) {
      const s = Math.ceil(left / 1000)
      G = rm ? 0 : Math.min(1, Math.max(0, Math.log10(s + 1) / Math.log10(7 * 86400 + 1)))
      css('--g', G.toFixed(3))
      if (s <= 10 && !final && !rm) {
        final = true
        R.classList.add('final')
        $('.kick').setAttribute('data-alt', 'any second now')
        say('here she comes…', 3000)
        pose('her', 'stareTry')
        roll()
      }
      if (final) {
        thump(56, 0.22); thump(52, 0.16, 0.18) // heartbeat
        const n = $('.t')
        if (!rm) n.animate([{ scale: '1' }, { scale: '1.06' }, { scale: '.98' }, { scale: '1.04' }, { scale: '1' }], { duration: 520, easing: 'ease-out' })
        if (s <= 3) shake((4 - s) * 0.5)
        if (s <= 5 && full()) hop(10 + (6 - s) * 4)
      }
      // she peeks at the full minute
      if (s % 60 === 0 && s > 10) peek()
    }
    const roll = () => {
      // drumroll that speeds up toward zero
      let gap = 140
      const f = () => { if (!alive || opened) return; snare(0.05); gap = Math.max(38, gap * 0.97); later(gap, f) }
      f()
    }
    async function peek() {
      if (!full() || opened || busy) return
      busy = true
      say('is it time? …no. back inside', 2800)
      pose('her', 'leanIn', 1600)
      await tween('peek', 1, 500); await nap(600); await tween('peek', 0, 400)
      busy = false
    }

    // ---------- zero: the door swings open, the light floods in, everyone rushes past you ----------
    async function openDoor() {
      opened = true; busy = true
      R.classList.remove('final')
      R.classList.add('open')
      setOpen(true)
      $('.kick').setAttribute('data-alt', 'it is time')
      document.title = 'come in ♡'
      if (rm) return
      chime()
      rig?.setPose('all', 'waveHero')
      later(1500, () => rig?.setPose('all', 'runSkid'))
      say('okay okay okay. coming ♡', 4000)
      setDoor(104)
      shake(1.4)
      await nap(700)
      await hop(40)
      await nap(300)
      crew.forEach((m, i) => {
        m.el.animate([{ scale: '1 1', opacity: 0.9 }, { scale: '1.5 1.9', opacity: 0.9, offset: 0.6 }, { scale: '2 2.4', opacity: 0 }], { duration: 1300, delay: 120 * i, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' })
      })
      if (crew.length) say('they all rush in ♡', 2400)
      sh.animate([{ scale: '1 1' }, { scale: '1.5 1.9' }], { duration: 1500, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' })
      await nap(1400)
      if (!mq.matches) {
        const hb = $('.herback')
        hb.animate([{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(-26vh) scale(.82) rotate(-2deg)', offset: 0.4 }, { transform: 'translateY(-52vh) scale(.5) rotate(2deg)' }], { duration: 3200, easing: 'cubic-bezier(.4,0,.5,1)', fill: 'forwards' })
      }
      sh.animate([{ opacity: 0.94 }, { opacity: 0 }], { duration: 1600, delay: 1000, fill: 'forwards' })
      confetti(fx, R.clientWidth / 2, R.clientHeight * 0.32, 30)
      await nap(2600)
      say('this way ♡', 3000)
      $<HTMLButtonElement>('.enter').focus({ preventScroll: true })
    }

    // already over (slow tab, clock skew): open straight away
    if (end <= now + 1000) later(1200, () => { if (!opened) openDoor() })

    // everything below is motion and play: none of it with reduced motion
    if (rm) {
      return () => { alive = false; timers.forEach(clearTimeout); offs.forEach((f) => f()); clearTimeout(sayT); document.title = oldTitle }
    }

    // ---------- springs (digits + kicker letters) and balls ----------
    let lts: Spring[] = []
    let measured = 0
    let solid: Spring[] = [] // only the digits and the colons are solid for the balls, the kicker text is not
    // The balls collide with a FIXED copy of each digit/colon (rest position, from its non-moving parent), so the digits
    // shaking, squashing or wobbling never changes where a ball lands. The real springs only get a visual kick.
    const measure = () => {
      lts = measureSprings(R, [...R.querySelectorAll<HTMLElement>('.ui .jl')], lts, 0.12)
      const hr = R.getBoundingClientRect()
      solid = []
      for (const host of R.querySelectorAll<HTMLElement>('.ui .n, .ui .col')) {
        const r = host.getBoundingClientRect(), mine = lts.filter((L) => host === L.el || host.contains(L.el))
        if (!mine.length) continue
        const dy = host.classList.contains('col') ? mine[0].y : 0 // the colon is its own spring, the digit row's box does not move
        solid.push({ el: mine[0].el, l: Math.min(...mine.map((L) => L.l)), r: Math.max(...mine.map((L) => L.r)), t: r.top - hr.top - dy + r.height * 0.12, b: r.bottom - hr.top - dy - r.height * 0.1, y: 0, v: 0 })
      }
      measured = performance.now()
    }
    const balls: (Ball & { off: () => void; kind: string })[] = []
    let zTop = 1
    const spawn = (kind: string, x: number, y: number, vx: number, vy: number) => {
      const el = document.createElement('div')
      el.className = 'ball'
      el.dataset.k = kind
      el.innerHTML = BALLS[kind] ?? ''
      fx.appendChild(el)
      const b = makeBall(el, x - S / 2, y - S / 2, vx, vy)
      b.sq = 0.5
      // the grabbed ball comes to the top, so overlapping balls never steal the drag
      const off = bindBall(b, R, false, () => { lastInput = Date.now(); wake(); el.style.zIndex = String(++zTop) }, S, 0.75)
      balls.push(Object.assign(b, { off, kind }))
      if (balls.length > MAX_BALLS) {
        const o = balls.shift()!
        o.off(); puff(o.x + S / 2, o.y + S / 2, 6); o.el.remove()
        if (Math.random() < 0.5) say('okay that is a ball pit now', 2200)
      }
      return b
    }

    // ---------- headpats on her shadow ----------
    let pats = 0, lastX = 0, dir = 0, acc = 0, patHide: ReturnType<typeof setTimeout> | undefined, meltT: ReturnType<typeof setTimeout> | undefined
    const pat = (x: number, y: number) => {
      pats++
      wake()
      patc.textContent = pats >= 25 ? `♡ ${pats} headpats · she is a puddle` : pats >= 10 ? `♡ ${pats} headpats · she is melting` : `♡ ${pats} headpat${pats > 1 ? 's' : ''}`
      patc.style.left = x + 'px'; patc.style.top = y - 60 + 'px'
      patc.classList.add('on')
      clearTimeout(patHide); patHide = setTimeout(() => patc.classList.remove('on'), 2500)
      hand.classList.add('pat'); later(120, () => hand.classList.remove('pat'))
      const h = document.createElement('span')
      h.className = 'heart'; h.textContent = '♥'; h.style.left = x + 'px'; h.style.top = y - 30 + 'px'
      fx.appendChild(h)
      h.animate([{ transform: 'translate(-50%,0) scale(.5)', opacity: 1 }, { transform: `translate(${(Math.random() - 0.5) * 70 - 10}px,-80px) scale(1.2)`, opacity: 0 }], { duration: 900, easing: 'ease-out' }).finished.then(() => h.remove(), () => h.remove())
      pose('her', 'blush', 4200)
      if (pats >= 10) P.melt = Math.min(1, (pats - 9) / 16)
      if (pats === 10) say('she is melting ♡', 2400)
      if (pats === 25) { say('…she is a puddle now. good job', 3000) }
      clearTimeout(meltT)
      meltT = setTimeout(() => { if (!alive) return; void tween('melt', 0, 900, boing).then(() => { if (pats >= 25) { say('okay okay i am fine ♡', 2400); pats = 0 } }) }, 4000)
    }
    on(head, 'pointerenter', (e: PointerEvent) => { hand.classList.add('on'); lastX = e.clientX })
    on(head, 'pointerleave', () => hand.classList.remove('on'))
    on(head, 'pointermove', (e: PointerEvent) => {
      const dx = e.clientX - lastX
      lastX = e.clientX
      if (Math.abs(dx) < 1) return
      const d = Math.sign(dx)
      if (d === dir) acc += Math.abs(dx)
      else { if (acc > 18) pat(e.clientX, e.clientY); dir = d; acc = Math.abs(dx) }
    })
    on(head, 'click', (e: MouseEvent) => { e.stopPropagation(); pat(e.clientX, e.clientY) })

    // ---------- idle: knock after 9 s, fall asleep after 30 s ----------
    let lastInput = Date.now(), knocked = false, asleep = false
    let zzz: ReturnType<typeof setInterval> | undefined
    const headXY = anchor
    const sleep = async () => {
      if (asleep || opened || !full()) return
      asleep = true; busy = true
      say('…zzz', 2400)
      pose('her', 'dozeCounter')
      await tween('slump', 1, 1200)
      zzz = setInterval(() => {
        if (!alive) return
        const [x, y] = headXY()
        const z = document.createElement('span')
        z.className = 'zz'; z.textContent = 'z'; z.style.left = x + 'px'; z.style.top = y + 'px'
        fx.appendChild(z)
        z.animate([{ transform: 'translate(0,0) scale(.6) rotate(-10deg)', opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: `translate(${30 + Math.random() * 30}px,-90px) scale(1.4) rotate(14deg)`, opacity: 0 }], { duration: 2200, easing: 'ease-out' }).finished.then(() => z.remove(), () => z.remove())
      }, 900)
    }
    const wake = () => {
      lastInput = Date.now(); knocked = false
      if (!asleep) return
      asleep = false
      clearInterval(zzz)
      const [x, y] = headXY()
      const b = document.createElement('span')
      b.className = 'bang'; b.textContent = '!'; b.style.left = x + 'px'; b.style.top = y - 20 + 'px'
      fx.appendChild(b)
      b.animate([{ scale: '0', opacity: 1 }, { scale: '1.4', opacity: 1, offset: 0.3 }, { scale: '1', opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.34,1.56,.64,1)' }).finished.then(() => b.remove(), () => b.remove())
      say('i was NOT sleeping', 2400)
      pose('her', 'flail', 1100)
      void tween('slump', 0, 260).then(() => hop(44)).then(() => { busy = false })
    }
    const idle = setInterval(async () => {
      if (!alive || opened || !full() || inLab()) return
      const quiet = Date.now() - lastInput
      if (quiet > 30000 && knocked && !busy) return void sleep()
      if (quiet < 9000 || knocked || busy) return
      knocked = true; busy = true
      say('knock knock? (she taps the door frame behind you)', 3000)
      pose('her', 'knockScreen', 2200)
      for (let i = 0; i < 3; i++) { thump(140, 0.12); shake(0.35); await tween('tilt', 6, 90); await tween('tilt', -3, 90) }
      await tween('tilt', 0, 200)
      busy = false
      later(9000, () => { if (!asleep && Date.now() - lastInput > 17000) say('hellooo? still there??', 2600) })
    }, 1000)
    const chatter = setInterval(() => { if (!opened && !busy && full() && !document.hidden) { say(LINES[Math.floor(Math.random() * LINES.length)], 3600); pose('her', Math.random() < 0.5 ? 'waveGlass' : 'stareTry', 2600) } }, 13000)

    // ---------- the light behind you: shush, and every 4th click someone else squeezes in ----------
    let hits = 0
    const hitBtn = $('.hit')
    on(hitBtn, 'click', async () => {
      wake()
      if (opened || busy) return
      hits++
      if (hits % 4 === 0) return addShadow()
      busy = true
      say(hits > 6 ? 'you really want to see her, huh ♡' : 'shhh!! not yet ♡ (she nudges the door shut)')
      pose('her', 'cheekyCover', 1400)
      setDoor(base + 12); void hop(30)
      shake(); thump(90, 0.14)
      await nap(1100); setDoor(base); busy = false
    })
    on(hitBtn, 'dblclick', () => addShadow())

    // ---------- moon: winks, wobbles, then falls out of the sky and becomes a ball ----------
    let moonN = 0, moonGone = false, star = false
    const win = $('.win'), moon = $('.moon')
    on(win, 'click', () => {
      wake()
      if (star) { star = false; say('wish made ♡ (it is a secret)', 2600); confetti(fx, win.getBoundingClientRect().left + 40, win.getBoundingClientRect().top + 30, 14); return }
      if (moonGone) return say('the moon is… out. she will be back', 2400)
      moonN++
      if (moonN < 4) {
        moon.classList.remove('wink'); void moon.offsetWidth; moon.classList.add('wink')
        say(['the moon winks at you', 'it winked again. that is flirting', 'stop poking the moon'][moonN - 1], 2400)
      } else if (moonN === 4) {
        moon.animate([{ rotate: '0deg' }, { rotate: '-18deg' }, { rotate: '14deg' }, { rotate: '-8deg' }, { rotate: '0deg' }], { duration: 700, easing: 'ease-out' })
        say('careful. it is loose', 2200)
      } else {
        moonGone = true; moonN = 0
        const r = moon.getBoundingClientRect(), hr = R.getBoundingClientRect()
        win.classList.add('nomoon')
        spawn('moon', r.left + r.width / 2 - hr.left, r.top + r.height / 2 - hr.top, 3, -4)
        shake(0.6)
        say('oops. the moon fell', 2600)
        later(15000, () => { win.classList.remove('nomoon'); moon.animate([{ translate: '0 120%' }, { translate: '0 -10%', offset: 0.7 }, { translate: '0 0' }], { duration: 900, easing: 'cubic-bezier(.34,1.56,.64,1)' }); moonGone = false; say('a new moon rises ♡', 2400) })
      }
    })
    const shoot = () => {
      if (!alive) return
      if (!opened && !moonGone && !document.hidden) {
        const s = $('.shoot')
        star = true
        s.classList.remove('go'); void s.offsetWidth; s.classList.add('go')
        later(1400, () => { star = false })
      }
      later(22000 + Math.random() * 20000, shoot)
    }
    later(12000, shoot)

    // ---------- poster: wiggles, flips, falls off the wall ----------
    let posterN = 0, posterDown = false
    const poster = $('.poster')
    on(poster, 'click', async () => {
      wake()
      if (posterDown) return
      posterN++
      if (posterN === 1) {
        poster.animate([{ rotate: '0deg' }, { rotate: '-9deg' }, { rotate: '7deg' }, { rotate: '-3deg' }, { rotate: '0deg' }], { duration: 650, easing: 'ease-out' })
        say('codes are for later. keep them safe ♡', 2600)
      } else if (posterN === 2) {
        poster.classList.add('flip')
        say('there is something on the back', 2400)
      } else {
        posterDown = true; posterN = 0
        const r = poster.getBoundingClientRect(), hr = R.getBoundingClientRect()
        const fall = hr.height - r.bottom - 12
        await poster.animate([{ translate: '0 0', rotate: '0deg' }, { translate: '-6px -14px', rotate: '-14deg', offset: 0.15 }, { translate: `-40px ${fall}px`, rotate: '-82deg' }], { duration: 900, easing: 'cubic-bezier(.55,0,1,.45)', fill: 'forwards' }).finished.catch(() => {})
        if (!alive) return
        puff(r.left + r.width / 2 - hr.left - 40, hr.height - 14, 9); shake(0.6); thump(70, 0.16)
        say('…she will fix that later', 2600)
        await nap(9000)
        poster.getAnimations().forEach((a) => a.cancel())
        poster.classList.remove('flip')
        poster.animate([{ scale: '0', rotate: '-30deg' }, { scale: '1.15', rotate: '8deg', offset: 0.6 }, { scale: '1', rotate: '0deg' }], { duration: 600, easing: 'cubic-bezier(.34,1.56,.64,1)' })
        posterDown = false
        say('someone put it back ♡', 2200)
      }
    })

    // ---------- poke the clock: jelly, and too many pokes knock a digit off ----------
    let pokes: number[] = []
    on($('.t'), 'pointerdown', (e: PointerEvent) => {
      wake()
      const b = (e.target as HTMLElement).closest<HTMLElement>('.jl')
      const hr = R.getBoundingClientRect()
      kickSprings(lts, e.clientX - hr.left, 14, 220)
      jelly(b ?? undefined)
      const t = Date.now()
      pokes = pokes.filter((p) => t - p < 2000).concat(t)
      if (pokes.length >= 6 && b) {
        pokes = []
        say('stop poking the clock, it is fragile', 2600)
        const r = b.getBoundingClientRect()
        const fall = hr.height - r.bottom - 10
        b.animate([{ translate: '0 0', rotate: '0deg' }, { translate: `0 ${fall}px`, rotate: '200deg', offset: 0.45 }, { translate: `0 ${fall - 60}px`, rotate: '250deg', offset: 0.6 }, { translate: `0 ${fall}px`, rotate: '280deg', offset: 0.75 }, { translate: `0 ${fall}px`, rotate: '280deg', offset: 0.9 }, { translate: '0 0', rotate: '360deg' }], { duration: 3200, easing: 'ease-in-out' })
        later(1450, () => { puff(r.left + r.width / 2 - hr.left, hr.height - 12, 7); thump(80, 0.14) })
      }
    })

    // ---------- keyboard: konami code and secret words ----------
    let kseq: string[] = [], typed = ''
    const party = () => {
      say('cheat code accepted ♡ +30 lives (still closed though)', 3600)
      R.classList.add('party')
      pose('all', 'waveHero', 4400)
      confetti(fx, R.clientWidth * 0.3, R.clientHeight * 0.3, 24); confetti(fx, R.clientWidth * 0.7, R.clientHeight * 0.3, 24)
      let n = 0
      const dance = () => {
        if (!alive || n++ > 8) { R.classList.remove('party'); return }
        void hop(26)
        crew.forEach((m, i) => later(i * 70, () => m.el.animate([{ scale: '1 1' }, { scale: '1.1 .8' }, { scale: '.9 1.2' }, { scale: '1 1' }], { duration: 420, easing: 'cubic-bezier(.34,1.56,.64,1)' })))
        later(480, dance)
      }
      dance()
    }
    const words: Record<string, () => void> = {
      crew: addShadow,
      boo: () => {
        say('EEP!', 1600); void hop(70); shake(1.2); pose('all', 'flail', 1200)
        crew.forEach((m, i) => m.el.animate([{ translate: '0 0' }, { translate: `${(i % 2 ? 1 : -1) * 30}px -8%` }, { translate: '0 0' }], { duration: 500, delay: i * 40, easing: 'cubic-bezier(.34,1.56,.64,1)' }))
      },
      open: async () => {
        if (busy) return
        busy = true
        say('the door creaks…', 1600); setDoor(base + 30)
        await nap(900)
        setDoor(base - 6); shake(1.5); thump(60, 0.25); say('SLAM. nice try ♡', 2600); pose('all', 'flail', 900)
        await nap(700); setDoor(base); busy = false
      },
      reokiy: () => {
        say('that is her name ♡', 2200)
        const xs = lts.map((L) => (L.l + L.r) / 2).sort((a, b) => a - b)
        xs.forEach((x, i) => later(i * 55, () => kickSprings(lts, x, -16, 30)))
      },
      ball: () => { say('ball rain ♡', 1800); for (let i = 0; i < 6; i++) later(i * 120, () => spawn(KINDS[i % 3], R.clientWidth * (0.2 + Math.random() * 0.6), -S, (Math.random() - 0.5) * 6, 2)) },
      please: async () => { say('…she thinks about it', 1800); await nap(1200); await peek(); say('no ♡', 1800) },
      sleep: () => { lastInput = 0; knocked = true; void sleep() },
      love: () => { say('♡ ♡ ♡', 2000); const [x, y] = headXY(); for (let i = 0; i < 8; i++) later(i * 90, () => pat(x + (Math.random() - 0.5) * 60, y + 20)) },
      time: () => void peek(),
      catch: () => void throwBall(),
      fish: () => { if (prop) void fish(); else void rollIn(false).then(() => later(500, () => void fish())) },
    }
    on(window, 'keydown', (e: KeyboardEvent) => {
      wake(); armed = true
      if (opened) return
      kseq = [...kseq, e.key.length === 1 ? e.key.toLowerCase() : e.key].slice(-KONAMI.length)
      if (kseq.join() === KONAMI.join()) { kseq = []; party(); return }
      if (e.key.length !== 1 || !/[a-z]/i.test(e.key) || e.ctrlKey || e.metaKey || e.altKey) return
      typed = (typed + e.key.toLowerCase()).slice(-12)
      for (const w in words) if (typed.endsWith(w)) { typed = ''; words[w](); break }
    })
    // dev only: /lab/anim > Lugares > Gags fires the room's gags by hand (cd:<secret word>, cd:party, cd:knock, cd:door)
    if (process.env.NODE_ENV !== 'production' && typeof BroadcastChannel !== 'undefined') {
      const lab: Record<string, () => void> = {
        ...Object.fromEntries(Object.entries(words).map(([k, f]) => ['cd:' + k, f])),
        'cd:party': party,
        'cd:door': () => { if (!opened) void openDoor() },
        'cd:knock': async () => {
          if (opened || busy) return
          busy = true
          say('knock knock? (she taps the door frame behind you)', 3000)
          pose('her', 'knockScreen', 2200)
          for (let i = 0; i < 3; i++) { thump(140, 0.12); shake(0.35); await tween('tilt', 6, 90); await tween('tilt', -3, 90) }
          await tween('tilt', 0, 200)
          busy = false
        },
      }
      const ch = new BroadcastChannel('animlab')
      ch.onmessage = (e) => { const g = (e.data as { gag?: string } | null)?.gag; if (g && lab[g]) { wake(); lab[g]() } }
      offs.push(() => ch.close())
    }

    // ---------- pointer: torch, lean toward you, letters react to the cursor, balls from the floor ----------
    let px = -1, py = -1, hitEl: HTMLElement | null = null
    on(window, 'pointermove', (e: PointerEvent) => {
      lastInput = Date.now()
      torchMove(e)
      if (full()) { const nx = e.clientX / innerWidth - 0.5; P.lean = nx * 26; css('--lx', (-nx * 40).toFixed(1)) }
      hand.style.left = e.clientX + 'px'; hand.style.top = e.clientY + 'px'
      const hr = R.getBoundingClientRect(), x = e.clientX - hr.left, y = e.clientY - hr.top
      const dy = px < 0 ? 0 : y - py
      px = x; py = y
      let over: HTMLElement | null = null
      for (const L of lts) {
        const h = (L.r - L.l) * 1.6
        if (x > L.l && x < L.r && y > L.t + L.y - 8 && y < L.t + L.y + h) {
          over = L.el
          if (L.el !== hitEl) { L.v += Math.max(-6, Math.min(14, dy)) * 0.7 + 3; jelly(L.el) }
        }
      }
      hitEl = over
      if (lts.length && !raf) raf = requestAnimationFrame(loop)
    })
    on(window, 'pointerdown', () => { armed = true; wake() })
    let wheelT = 0
    on(window, 'wheel', () => { if (Date.now() - wheelT > 6000 && full()) { wheelT = Date.now(); say('no scrolling in here ♡ it is one room', 2200); shake(0.4) } }, { passive: true })
    let leftT = 0
    on(document, 'pointerout', (e: PointerEvent) => {
      if (e.relatedTarget || !full() || Date.now() - leftT < 20000 || opened) return
      leftT = Date.now(); say('where are you going?', 2000); void tween('lean', e.clientX < innerWidth / 2 ? -30 : 30, 300)
    })

    // ---------- the loop: pose, springs, balls ----------
    let raf = 0
    const t0 = performance.now()
    let ouchT = 0, moonT = 0, lastT = performance.now()
    const loop = (t: number) => {
      raf = 0
      if (!alive) return
      const k = (t - t0) / 1000
      if (!opened && full()) {
        P.sway = Math.sin(k * (final ? 3.2 : 0.9)) * (final ? 9 : 6) * (asleep ? 0.2 : 1) * (rig ? 0.35 : 1)
        applyPose()
        for (const m of crew) {
          const sw = Math.sin(k * m.f + m.ph) * 5 + P.lean * 0.6
          m.el.style.setProperty('--sx', (sw * 1.2).toFixed(1) + 'px')
          m.el.style.setProperty('--sk', (-sw * 0.5).toFixed(2))
        }
      } else if (opened || !full()) applyPose()
      if (performance.now() - measured > 250) measure()
      placeSay()
      // fixed 60 Hz steps: same speed on a 120 Hz screen, and a long frame (or a tab coming back) never teleports a ball
      const n = Math.min(3, Math.max(1, Math.round((t - lastT) / (1000 / 60))))
      lastT = t
      const W = R.clientWidth, H = R.clientHeight
      const hits: ReturnType<typeof stepBall>[] = balls.map(() => ({}))
      const vys = balls.map((b) => b.vy)
      for (let i = 0; i < n; i++) {
        stepSprings(lts)
        if (collideBalls(balls, S)) thump(200, 0.03)
        balls.forEach((b, j) => { const h = stepBall(b, solid, W, H, S, false), o = hits[j]; o.letter = o.letter ?? h.letter; o.floor = o.floor ?? h.floor; o.wall = o.wall ?? h.wall })
      }
      balls.forEach((b, j) => {
        const hit = hits[j], vy = vys[j]
        if (hit.letter) { const real = lts.find((x) => x.el === hit.letter!.el); if (real) real.v += 6; jelly(hit.letter.el); thump(180, 0.05) }
        if (hit.floor && hit.floor > 9) {
          puff(b.x + S / 2, H - 6, 5)
          // a ball landing on her shadow makes her flinch
          const r = sh.getBoundingClientRect()
          if (b.x + S / 2 > r.left && b.x + S / 2 < r.right && t - ouchT > 2500 && !opened) { ouchT = t; void hop(34); pose('her', 'rubHead', 1600); say(['hey!', 'ow ♡', 'rude', 'she felt that'][Math.floor(Math.random() * 4)], 1600) }
        }
        if (!moonGone && Math.hypot(b.vx, vy) > 9 && t - moonT > 3000) {
          const r = win.getBoundingClientRect()
          if (b.x + S > r.left && b.x < r.right && b.y + S > r.top && b.y < r.bottom) { moonT = t; moon.classList.remove('wink'); void moon.offsetWidth; moon.classList.add('wink'); say('clonk. the moon is fine', 1800) }
        }
      })
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    // ---------- cipher: her phrases are written in nonsense symbols and decode, letter by letter, as zero gets closer ----------
    const cip = new WeakMap<HTMLElement, { o: string; r: number[] }>()
    const cipher = () => {
      for (const el of R.querySelectorAll<HTMLElement>('.kick .jl, .u small, .poster .pf')) {
        let c = cip.get(el)
        const cur = el.textContent ?? ''
        if (!c || (cur !== c.o && ![...cur].some((ch) => GL.includes(ch)))) { c = { o: cur, r: [...cur].map(() => Math.random()) }; cip.set(el, c) }
        const th = Math.pow(1 - G, 1.3)
        const out = [...c.o].map((ch, i) => (ch === ' ' || ch === '♡' || G <= 0.02 || c!.r[i] < th ? ch : GL[Math.floor(Math.random() * GL.length)])).join('')
        if (out !== cur) el.textContent = out
      }
      later(G > 0.02 ? 150 : 600, cipher)
    }
    later(100, cipher)

    // ---------- glitch bursts: scrambled letters, jitter and flicker, rarer and shorter as zero gets closer ----------
    const glitchEl = (el: HTMLElement | undefined) => {
      if (!el || el.dataset.gl) return
      el.dataset.gl = '1'
      el.classList.add('gl')
      later(180 + Math.random() * 900 * G + 120, () => { el.classList.remove('gl'); delete el.dataset.gl })
    }
    const burst = () => {
      if (!opened && G > 0.02 && !document.hidden) {
        const pool = [...R.querySelectorAll<HTMLElement>('.kick .jl, .u small, .poster .pf, .n')]
        const n = 2 + Math.round(G * 8)
        for (let i = 0; i < n; i++) glitchEl(pool[Math.floor(Math.random() * pool.length)])
        if (Math.random() < G * 0.25) { document.title = scramble(TITLE, G * 0.4); later(260, () => { if (!opened && !document.hidden) document.title = TITLE }) }
      }
      later(160 + (1 - G) * 2200 + Math.random() * 500, burst)
    }
    later(500, burst)

    // ---------- events: she throws a ball at you; a ball rolls in from the door and she fishes it back out ----------
    const doorX = () => { const hr = R.getBoundingClientRect(), r = $('.edge').getBoundingClientRect(); return r.left + r.width / 2 - hr.left }
    const throwBall = async () => {
      if (!full() || opened || busy) return
      busy = true
      pose('her', 'throwWind')
      say(['catch! ♡', 'think fast', 'heads up!'][Math.floor(Math.random() * 3)], 2200)
      await Promise.all([tween('tilt', -9, 420), tween('hop', -24, 420)]) // wind-up: leans back and crouches
      pose('her', 'throwIt', 900)
      const kind = KINDS[Math.floor(Math.random() * 3)]
      const b = spawn(kind, doorX() + (Math.random() - 0.5) * 120, R.clientHeight, (Math.random() - 0.5) * 14, -24 - Math.random() * 8)
      b.el.animate([{ scale: '3' }, { scale: '.85', offset: 0.8 }, { scale: '1' }], { duration: 700, easing: 'cubic-bezier(.2,.7,.3,1)' }) // flies away from us into the room
      puff(b.x + S / 2, R.clientHeight - 8, 8); shake(0.5); thump(120, 0.1)
      void tween('hop', 12, 120).then(() => tween('hop', 0, 300, boing))
      await tween('tilt', 8, 120)
      await tween('tilt', 0, 380, boing)
      busy = false
    }
    // The ball and her rod live in her shadow's 3D space (rig units, her feet at x=z=0): the rig draws rod, line, hook and
    // the ball's own shadow into her silhouette, and the visible ball is placed where its floor contact lands on the page,
    // through the same projection. So everything shares one vanishing point, one light and one penumbra.
    const markers = (): [number, number][] | null => {
      const ms = sh.querySelectorAll<HTMLElement>('.real .mk')
      if (ms.length !== 4) return null
      const hr = R.getBoundingClientRect()
      return [...ms].map((m) => { const r = m.getBoundingClientRect(); return [r.left - hr.left, r.top - hr.top] })
    }
    /** canvas (0..1) -> room px, a projective map fitted to the four corners of her shadow canvas as the page draws them */
    const homography = (q: [number, number][]) => {
      const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q
      const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3
      let g = 0, hh = 0
      if (Math.abs(sx) > 1e-6 || Math.abs(sy) > 1e-6) { const den = dx1 * dy2 - dx2 * dy1; g = (sx * dy2 - dx2 * sy) / den; hh = (dx1 * sy - sx * dy1) / den }
      const A = x1 - x0 + g * x1, B = x3 - x0 + hh * x3, D = y1 - y0 + g * y1, E = y3 - y0 + hh * y3
      return (u: number, v: number): [number, number] => { const w = g * u + hh * v + 1; return [(A * u + B * v + x0) / w, (D * u + E * v + y0) / w] }
    }
    type Prop = { el: HTMLElement; along: number; lat: number; y: number; hooked: boolean; kind: string; sq: number }
    let prop: Prop | null = null
    /** world point of the ball's floor contact */
    const worldOf = (p: Prop): [number, number, number] => {
      const [lx, lz] = rig!.light, [sx, sz] = rig!.side
      return [lx * p.along + sx * p.lat, rig!.floor, lz * p.along + sz * p.lat]
    }
    /** draws the visible ball (page) and its shadow (rig) for the prop's current world position */
    const paintProp = (p: Prop, rot = 0) => {
      const q = markers()
      if (!q || !rig) return
      const H2 = homography(q), [x, fy, z] = worldOf(p), r = rig.ballR, [sx, sz] = rig.side
      const c = H2(...rig.project([x, fy, z]))
      const e1 = H2(...rig.project([x - sx * r, fy, z - sz * r])), e2 = H2(...rig.project([x + sx * r, fy, z + sz * r]))
      const diam = Math.max(8, Math.hypot(e2[0] - e1[0], e2[1] - e1[1]))
      const k = diam / S, lift = p.y * (diam / (2 * r))
      p.el.style.transform = `translate(${(c[0] - S / 2).toFixed(1)}px,${(c[1] - lift - diam / 2 - S / 2).toFixed(1)}px) scale(${(k * (2 - p.sq)).toFixed(3)},${(k * p.sq).toFixed(3)}) rotate(${rot.toFixed(0)}deg)`
      rig.gear({ ball: [x, fy + r + p.y, z] })
    }
    const run = (ms: number, f: (t: number) => void) => new Promise<void>((res) => {
      const t0 = performance.now()
      const g = (now: number) => { if (!alive) return res(); const t = Math.min(1, (now - t0) / ms); f(t); if (t < 1) requestAnimationFrame(g); else res() }
      requestAnimationFrame(g)
    })
    const dropProp = (p: Prop) => {
      p.el.remove()
      if (prop === p) prop = null
      rig?.gear({ ball: null, hook: null })
    }
    const rollIn = async (thenFish = true) => {
      if (!full() || opened || prop || !rig || !markers()) return
      const u = rig.unit, kind = KINDS[Math.floor(Math.random() * 3)]
      const el = document.createElement('div')
      el.className = 'ball prop'; el.dataset.k = kind; el.innerHTML = BALLS[kind]
      fx.appendChild(el)
      const p: Prop = { el, along: -1.3 * u, lat: (Math.random() - 0.5) * 0.3 * u, y: 0, hooked: false, kind, sq: 1 }
      prop = p
      // grab it before she does: it becomes yours (a normal ball)
      el.addEventListener('pointerdown', (e) => {
        if (p.hooked || prop !== p) return
        e.stopPropagation()
        const r = el.getBoundingClientRect(), hr = R.getBoundingClientRect()
        dropProp(p)
        spawn(p.kind, r.left + r.width / 2 - hr.left, r.top + r.height / 2 - hr.top, 0, -6)
        say('hey, that was hers', 2000)
      })
      const a0 = p.along, a1 = (1 + Math.random() * 1.2) * u, lat0 = p.lat, lat1 = (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.2) * u
      say('…is that a ball?', 2200)
      await run(2600, (t) => {
        if (prop !== p) return
        const e = 1 - Math.pow(1 - t, 2.4)
        p.along = a0 + (a1 - a0) * e
        p.lat = lat0 + (lat1 - lat0) * e
        p.y = Math.abs(Math.sin(t * Math.PI * 3)) * (1 - t) * 0.28 * u // three bounces, each lower
        p.sq = p.y < 0.01 * u && t < 0.95 ? 0.8 : 1
        paintProp(p, e * 1100)
      })
      if (prop !== p || !alive) return
      p.sq = 1; paintProp(p, 1100)
      const q = markers()
      if (q) { const c = homography(q)(...rig.project(worldOf(p))); puff(c[0], c[1], 5) }
      if (thenFish) later(2000 + Math.random() * 2500, () => void fish())
    }
    let flex = 0, flexV = 0
    const flexStep = (target: number) => { flexV += (target - flex) * 0.18 - flexV * 0.16; flex += flexV; rig?.gear({ flex }) }
    const fish = async () => {
      const p = prop
      if (!p || p.hooked || !alive || opened || busy || !rig) return
      p.hooked = true
      busy = true
      const u = rig.unit
      say('wait. that one is hers', 2200)
      pose('her', 'fishHold')
      // 1 · out comes the rod
      await run(450, (t) => { rig?.gear({ show: 1 - Math.pow(1 - t, 4), hook: null }); flexStep(0) })
      rig.gear({ show: 1 })
      // 2 · wind-up: rod swings back over her shoulder, the tip lags behind (flex)
      pose('her', 'fishWind')
      await run(480, () => flexStep(-0.35))
      // 3 · whip: everything snaps forward, the tip overshoots and the line flies out in an arc over the floor
      pose('her', 'fishCast')
      flexV += 0.25
      const target = (): [number, number, number] => { const [x, fy, z] = worldOf(p); return [x, fy + rig!.ballR * 2.1, z] }
      const start = rig.tip()
      await run(820, (t) => {
        flexStep(0.05)
        const e = 1 - Math.pow(1 - t, 2), tg = target(), tp = rig!.tip()
        const s0 = t < 0.15 ? tp : start
        const hx = s0[0] + (tg[0] - s0[0]) * e, hz = s0[2] + (tg[2] - s0[2]) * e
        const hy = s0[1] + (tg[1] - s0[1]) * e + Math.sin(Math.PI * Math.min(1, t * 1.05)) * 0.35 * u // the arc over the floor
        rig!.gear({ hook: [hx, hy, hz], sag: 0.12 * u * (1 - t) + 0.05 * u })
      })
      // 4 · the hook settles: sinks onto the ball and bobs
      pose('her', 'fishHold')
      await run(700, (t) => {
        flexStep(0)
        const tg = target()
        rig!.gear({ hook: [tg[0], tg[1] - 0.03 * u * Math.sin(t * Math.PI * 4) * (1 - t), tg[2]], sag: 0.05 * u * (1 - t) + 0.02 * u })
      })
      if (!alive || prop !== p) { busy = false; return }
      thump(160, 0.06)
      say('got it ♡', 1800)
      // 5 · tugs: she leans back, the rod bends, the ball jerks toward her and squashes
      pose('her', 'fishReel')
      for (let i = 0; i < 3; i++) {
        const a0 = p.along
        await run(160, (t) => { flexStep(0.55); p.along = a0 - 0.05 * u * t; p.sq = 1 - 0.3 * Math.sin(t * Math.PI); paintProp(p, -14 * t); const tg = target(); rig!.gear({ hook: tg, sag: 0 }) })
        shake(0.25); thump(90, 0.08)
        await run(230, () => { flexStep(0.15); p.sq = 1; paintProp(p); rig!.gear({ hook: target(), sag: 0.01 * u }) })
      }
      // 6 · reel in: the ball is dragged back toward the door, wobbling and hopping, growing as it comes to us
      const a0 = p.along, l0 = p.lat
      await run(2100, (t) => {
        const e = t * t * (3 - 2 * t)
        flexStep(0.32 + 0.08 * Math.sin(t * 40))
        p.along = a0 + (-1.6 * u - a0) * e
        p.lat = l0 * (1 - e) + Math.sin(t * 16) * 0.05 * u * (1 - t)
        p.y = Math.abs(Math.sin(t * Math.PI * 5)) * 0.05 * u * (1 - t)
        paintProp(p, -t * 900)
        rig!.gear({ hook: target(), sag: 0.01 * u })
      })
      // 7 · the rod goes away
      dropProp(p)
      pose('her', 'fishHold')
      await run(380, (t) => { rig?.gear({ show: 1 - t }); flexStep(0) })
      rig.gear({ show: 0, flex: 0 })
      flex = flexV = 0
      rest('her')
      say(['catch of the day ♡', 'mine now', 'she says thank you'][Math.floor(Math.random() * 3)], 2200)
      busy = false
    }
    const event = () => {
      if (full() && !opened && !busy && !asleep && !document.hidden) { if (Math.random() < 0.5) void throwBall(); else void rollIn() }
      later(22000 + Math.random() * 26000, event)
    }
    later(14000, event)

    // the real shadow loads after the room is on screen; until then (and on failure) the CSS silhouette stands in
    later(400, () => {
      if (process.env.NODE_ENV !== 'development' || process.env.NEXT_PUBLIC_MASCOT === '0' || mq.matches || !alive) return
      import('../mascot/shadow').then((m) => m.startShadowRig()).then((r) => {
        if (!r) return
        if (!alive) return r.dispose()
        rig = r
        if (process.env.NODE_ENV !== 'production') (window as unknown as { __cdRig?: ShadowRig }).__cdRig = r // poke poses from devtools
        attachReal(sh, 'her')
        crew.forEach((m) => attachReal(m.el, m.k, m.x))
        if (asleep) rig.setPose('her', 'dozeCounter')
        requestAnimationFrame(() => requestAnimationFrame(() => R.classList.add('has-real'))) // after the first frame is drawn
      }).catch(() => {})
    })

    // a few balls to play with from the start, dropped in from the top
    if (!mq.matches) [0.18, 0.82, 0.1].forEach((fx0, i) => later(900 + i * 350, () => spawn(KINDS[i], R.clientWidth * fx0, -S, (0.5 - fx0) * 4, 0)))
    else later(600, () => spawn('heart', R.clientWidth * 0.8, -S, -1, 0))

    return () => {
      alive = false
      if (raf) cancelAnimationFrame(raf)
      clearInterval(idle); clearInterval(chatter); clearInterval(zzz)
      clearTimeout(sayT); clearTimeout(patHide); clearTimeout(meltT)
      timers.forEach(clearTimeout)
      offs.forEach((f) => f())
      balls.forEach((b) => { b.off(); b.el.remove() })
      crew.forEach((m) => m.el.remove())
      Object.values(poseT).forEach((x) => clearTimeout(x))
      rig?.dispose()
      void ac?.close().catch(() => {})
      document.title = oldTitle
    }
  }, [end, now])

  return (
    <main id="cd" ref={root} aria-label="reokiy is opening soon">
      <div className="wall" />
      <div className="doodles" aria-hidden="true">
        <span className="dd d1">she was here ♡</span>
        <span className="dd d2">do not open<br />until it is time</span>
        <span className="dd d3">||||  ||||  ||||  ||</span>
        <span className="dd d4">psst. type <b>crew</b></span>
        <span className="dd d5">r ♡ you</span>
        <svg className="dd d6" viewBox="0 0 60 50"><path d="M10 40 L14 12 L24 22 Q30 18 36 22 L46 12 L50 40 Q30 52 10 40 Z" /><circle cx="23" cy="31" r="2" /><circle cx="37" cy="31" r="2" /><path d="M27 37 Q30 40 33 37" /></svg>
        <svg className="dd d7" viewBox="0 0 80 40"><path d="M4 30 Q30 4 70 18" /><path d="M60 10 L71 18 L60 26" /></svg>
        <span className="dd d8">↑↑↓↓←→←→ba</span>
      </div>
      <div className="base" />
      <button type="button" className="win" aria-label="the moon outside the window">
        <span className="moon"><i className="lid" /></span>
        <i className="star" style={{ left: '20%', top: '30%' }} /><i className="star" style={{ left: '60%', top: '70%', animationDelay: '-1s' }} /><i className="star" style={{ left: '35%', top: '55%', animationDelay: '-2s' }} />
        <i className="shoot" />
      </button>
      <button type="button" className="poster" aria-label="a poster: got a code?">
        <span className="pf">got a<br />code?</span>
        <span className="pb">try typing<br />something ♡</span>
      </button>
      <div className="floor"><div className="planks" /></div>
      <div className="near" />
      <div className="spill"><div className="pool" /><div className="shadow" id="cdsh"><i /><b /><u /><u /></div></div>
      <div className="edge" />
      <div className="motes" aria-hidden="true">
        {Array.from({ length: 26 }, (_, i) => {
          // deterministic scatter (no Math.random in render: server and client must match)
          const r = (n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1
          const f = (n: number) => n.toFixed(1)
          return <i key={i} style={{ left: `${f(30 + r(1) * 40)}%`, bottom: `${f(r(2) * 40)}%`, '--dx': `${f((r(3) - 0.5) * 60)}px`, '--dy': `${f(-30 - r(4) * 90)}px`, animationDuration: `${f(4 + r(5) * 5)}s`, animationDelay: `${f(-r(6) * 8)}s` } as CSSProperties} />
        })}
      </div>
      <div className="herback" aria-hidden="true">{mockup && <span>her · 3d · seen from behind</span>}</div>
      <button type="button" className="hit" aria-label="the light behind you" />
      <div className="fx" aria-hidden="true" />
      <div className="say" aria-hidden="true" />
      <div className="ui">
        <span className="kick" aria-hidden="true">
          {KICK.split(' ').map((w, i) => (
            <span className="kw" key={i}>{[...w].map((c, j) => <span className="jl" key={j}>{c}</span>)} </span>
          ))}
        </span>
        <span className="sr">{KICK}</span>
        <Clock end={end} now={now} onSecond={(l) => second.current(l)} />
        <button type="button" className="enter" onClick={() => enter.current()} tabIndex={open ? 0 : -1}>come in ♡</button>
      </div>
      <EarlyKey />
      <div className="flood" /><div className="torch" /><div className="vig" />
      <div className="hand" aria-hidden="true"><svg viewBox="0 0 64 64"><path d="M14 40c-3-6-6-12-3-14s6 3 9 8V14c0-3 5-3 5 0v14-17c0-3 5-3 5 0v17-15c0-3 5-3 5 0v15-11c0-3 5-3 5 0v22c0 10-6 17-15 17-6 0-10-3-11-7z" /></svg></div>
      <span className="patc" aria-hidden="true" />
    </main>
  )
}
