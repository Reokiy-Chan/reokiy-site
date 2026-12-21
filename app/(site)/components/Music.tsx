'use client'
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from 'react'
import { ARTIST, FALLBACK_TRACKS, toTracks, type Track } from '../content/songs'
import { anim, face, reducedMotion, wait } from '../lib/motion'
import { getPose, setPose, type Pose } from '../mascot/director'
import { gagPose } from '../mascot/flags'
import { claim, isHolder, mascotOn, onMascotOn, unclaim } from '../mascot/presence'
import { getTrip, isSleepy, markTrip } from '../mascot/trip'
import MascotSlot from './MascotSlot'
import Turntable, { type Scratch, type TurntableRefs } from './Turntable'
import { createSpectrum } from './Visualizer'
import '../styles/sections/music.css'

const ROT = [6, -4, 3, -7, 5]
/** Existing poses she cycles through on the beat (one change every ~4 kicks). */
const DANCE: Pose[] = ['holdCup', 'blush', 'waveHero', 'blush']
const BACK = 'cubic-bezier(.34,1.56,.64,1)'
const fmt = (t: number) => (isFinite(t) ? Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0') : '0:00')
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const wide = () => matchMedia('(min-width: 768px)').matches

/* ---------- memory: volume, last record and where it stopped (silently skipped if storage is blocked) ---------- */
const KEY = 'rk-music'
type Memo = { v?: number; s?: string; t?: number }
function recall(): Memo {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || '{}') as Record<string, unknown>
    return {
      v: typeof d.v === 'number' && d.v >= 0 && d.v <= 1 ? d.v : undefined,
      s: typeof d.s === 'string' ? d.s : undefined,
      t: typeof d.t === 'number' && isFinite(d.t) && d.t >= 0 ? d.t : undefined,
    }
  } catch {
    return {}
  }
}
function remember(p: Memo) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...recall(), ...p }))
  } catch {
    /* private mode / blocked storage: no memory, no fuss */
  }
}

type Ctl = {
  angle: number
  speed: number
  target: number
  on: boolean
  cur: number
  run: number
  alive: boolean
  timer: number
  actx: AudioContext | null
  gain: GainNode | null
  vol: number
  /** A hand is on the record (scratch). */
  hold: boolean
  climbing: boolean
}

export default function Music() {
  const root = useRef<HTMLElement>(null)
  const head = useRef<HTMLHeadingElement>(null)
  const aud = useRef<HTMLAudioElement>(null)
  const mmBody = useRef<HTMLDivElement>(null)
  const mmSlot = useRef<HTMLElement | null>(null)
  const mmCap = useRef<HTMLDivElement>(null)
  const [asleep, setAsleep] = useState(false) // sleepy visit: she lies on the turntable until a song plays
  const asleepRef = useRef(false)
  asleepRef.current = asleep
  const an = useRef<AnalyserNode | null>(null)
  const [sp] = useState(() => createSpectrum(an))
  const refs: TurntableRefs = {
    tt: useRef(null),
    beam: useRef(null),
    platter: useRef(null),
    disk: useRef(null),
    vinyl: useRef(null),
    vlabel: useRef(null),
    rider: useRef(null),
    tarm: useRef(null),
    rpm: useRef(null),
    tcur: useRef(null),
    tdur: useRef(null),
    tbar: useRef(null),
  }
  const ctl = useRef<Ctl>({ angle: 0, speed: 0, target: 0, on: false, cur: 0, run: 0, alive: true, timer: 0, actx: null, gain: null, vol: 0.8, hold: false, climbing: false })
  const tracksRef = useRef<Track[]>(FALLBACK_TRACKS)
  const ld = useRef<{ run: number; undo: (() => void) | null }>({ run: 0, undo: null })
  const dance = useRef({ on: false, yielded: false, n: 0, i: 0, at: 0 })
  const sc = useRef({ on: false, last: 0, t: 0, v: 0 })
  // stable window listeners for the sleeve drag (the handlers themselves change every render)
  const [win] = useState(() => ({ move: (e: PointerEvent) => api.current.sleeveMove(e), up: (e: PointerEvent) => api.current.sleeveUp(e) }))
  const dg = useRef({ i: -1, s: null as HTMLElement | null, id: -1, x0: 0, y0: 0, x: 0, y: 0, tx: 0, ty: 0, tilt: 0, base: '', on: false, over: false, raf: 0 })

  const [split, setSplit] = useState(false)
  const [tracks, setTracks] = useState<Track[]>(FALLBACK_TRACKS)
  const [live, setLive] = useState(false)
  const [ready, setReady] = useState(false)
  const [reduced, setReduced] = useState(false)
  const [title, setTitle] = useState('pick a record')
  const [artist, setArtist] = useState('from the crate on the left ←')
  const [state, setState] = useState('no record')
  const [playing, setPlaying] = useState(false)
  const [vol, setVol] = useState(0.8)
  const [now, setNow] = useState(-1)
  const [flip, setFlip] = useState(-1)
  const [duds, setDuds] = useState<ReadonlySet<number>>(() => new Set())
  tracksRef.current = tracks

  const sleeves = () => [...(root.current?.querySelectorAll<HTMLElement>('.sleeve') ?? [])]
  const hasRecord = () => !!refs.vinyl.current?.classList.contains('on')

  function ensureAudio() {
    const k = ctl.current
    const a = aud.current
    if (k.actx || !a) return
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      const ctx = new AC()
      const src = ctx.createMediaElementSource(a)
      const node = ctx.createAnalyser()
      node.fftSize = 256
      node.smoothingTimeConstant = 0.72
      const g = ctx.createGain()
      g.gain.value = k.vol
      // the analyser sits before the volume, so the room still dances with the fader down
      src.connect(node)
      node.connect(g)
      g.connect(ctx.destination)
      a.volume = 1
      k.actx = ctx
      k.gain = g
      an.current = node
    } catch {
      /* no Web Audio: playback still works, the visualiser stays idle */
    }
  }

  function setGain(v: number, tc = 0) {
    const k = ctl.current
    const a = aud.current
    if (k.gain && k.actx) {
      const g = k.gain.gain
      g.cancelScheduledValues(k.actx.currentTime)
      if (tc) g.setTargetAtTime(v, k.actx.currentTime, tc)
      else g.value = v
    } else if (a) a.volume = v
  }

  /* ---------- the mascot grooves on the kick (existing poses, through the director) ---------- */
  function stopDance() {
    const d = dance.current
    if (!d.on) return
    d.on = false
    if (isHolder('music')) {
      if (DANCE.includes(getPose())) setPose('idle')
      unclaim('music')
    }
  }

  function beat(t: number) {
    const k = ctl.current
    const d = dance.current
    if (reducedMotion() || k.climbing) return
    // the dashed stand-in (no WebGL) bounces too
    mmBody.current?.animate([{ transform: 'scale(1.05,.95)' }, { transform: 'none' }], { duration: 200, easing: 'ease-out' })
    if (d.yielded || asleepRef.current || !mascotOn()) return
    if (!d.on) {
      d.on = true
      d.n = 4
      claim('music', () => {
        d.on = false
        d.yielded = true
        unclaim('music')
      })
    }
    if (++d.n >= 4 && t - d.at > 1800) {
      d.n = 0
      d.at = t
      setPose(DANCE[d.i++ % DANCE.length])
    }
  }

  function play(on: boolean) {
    const k = ctl.current
    const a = aud.current
    const tarm = refs.tarm.current
    if (!a || !tarm || !hasRecord()) return
    clearTimeout(k.timer)
    if (on) {
      const silent = !tracksRef.current[k.cur]?.src
      ensureAudio()
      k.actx?.resume().catch(() => {})
      tarm.style.rotate = '20deg'
      k.timer = window.setTimeout(() => {
        markTrip({ musicPlayed: true })
        if (silent) sp.ghost = true
        else
          a.play().catch((err: unknown) => {
            const n = (err as { name?: string } | null)?.name
            if (n === 'AbortError') return
            if (n === 'NotAllowedError') {
              api.current.play(false)
              setState('tap ▶ to drop the needle')
            } else api.current.broken()
          })
        k.target = 1
      }, 650)
      setState(silent ? 'no signal tonight · spinning anyway ♡' : 'now playing')
    } else {
      a.pause()
      sp.ghost = false
      k.target = 0
      tarm.style.rotate = '-8deg'
      if (a.getAttribute('src') && a.currentTime) remember({ t: a.currentTime })
      stopDance()
      setState('paused')
    }
    k.on = on
    setPlaying(on)
  }

  /** The record skips and the needle lifts: comic excuse for a file that will not load. */
  function broken() {
    const k = ctl.current
    if (!aud.current?.getAttribute('src')) return
    setDuds((d) => new Set(d).add(k.cur))
    play(false)
    setState("this one's scratched · pick another")
    refs.tarm.current?.animate([{ translate: '0 0' }, { translate: '3px -3px' }, { translate: '-2px 1px' }, { translate: '0 0' }], { duration: 200, iterations: 3 })
  }

  /** DJ change: the record is spun back hard, the sound winds down, then the needle lifts. */
  async function backspin() {
    const k = ctl.current
    const a = aud.current
    if (!a) return
    clearTimeout(k.timer)
    k.hold = false
    k.speed = -9
    k.target = 0
    try {
      a.playbackRate = 0.6
    } catch {
      /* out-of-range rates are ignored */
    }
    setGain(0, 0.12)
    setState('backspin!')
    await wait(520)
    a.pause()
    sp.ghost = false
    a.playbackRate = 1
    setGain(k.vol)
    if (refs.tarm.current) refs.tarm.current.style.rotate = '-8deg'
    k.on = false
    setPlaying(false)
    stopDance()
  }

  const release = (s: HTMLElement) => {
    s.classList.remove('drag')
    s.style.transform = ''
  }

  async function loadRecord(i: number, s: HTMLElement, dragged = false) {
    const k = ctl.current
    const track = tracksRef.current[i]
    const a = aud.current
    const { vinyl, vlabel, tarm } = refs
    if (!track || !a || !vinyl.current || !vlabel.current || !tarm.current || !k.alive || s.classList.contains('busy') || k.climbing) {
      if (dragged) release(s)
      return
    }
    const v = vinyl.current
    const pl = refs.platter.current
    const calm = reducedMotion()
    const rz = s.dataset.r
    const d = s.querySelector<HTMLElement>('.disc')!
    setFlip(-1)
    // a click mid-flight cancels the previous pick cleanly, then this one starts from wherever things are
    ld.current.undo?.()
    const my = ++ld.current.run
    const stale = () => {
      if (!k.alive || my !== ld.current.run) throw 0
    }
    let f: HTMLElement | null = null
    const undo = () => {
      f?.remove()
      f = null
      d.getAnimations().forEach((x) => x.cancel())
      d.style.visibility = ''
      s.classList.remove('busy')
      release(s)
    }
    ld.current.undo = undo
    s.classList.add('busy')
    try {
      if (k.on && !calm) {
        await backspin()
        stale()
      } else {
        play(false)
        k.speed = 0
      }
      tarm.current.style.rotate = '-8deg'
      if (calm) {
        release(s)
        vlabel.current.style.backgroundImage = `url(${track.cover})`
        v.classList.add('on')
        v.getAnimations().forEach((x) => x.cancel())
        v.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 })
      } else {
        // the old record lifts away while the new one comes out
        if (v.classList.contains('on') && !v.dataset.out) {
          v.dataset.out = '1'
          anim(v, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-36px) scale(1.04)', opacity: 0 }], { duration: 260, easing: 'cubic-bezier(.16,1,.3,1)' }).catch(() => {})
        }
        if (!dragged) {
          // 1. the sleeve eases out and the record slides from it, with speed left over
          const dw = d.offsetWidth
          const cur = getComputedStyle(d).transform
          const sc0 = getComputedStyle(s).transform
          anim(s, [{ transform: sc0 === 'none' ? `rotate(${rz}deg)` : sc0 }, { transform: 'translateX(110px) rotate(3deg)' }], { duration: 240, easing: 'cubic-bezier(.16,1,.3,1)' }).catch(() => {})
          await anim(d, [{ transform: cur }, { transform: `translateX(${dw * 0.92}px) rotate(80deg)` }], { duration: 230, easing: 'cubic-bezier(.4,.2,.9,.9)' })
          stale()
        }
        // 2. the same disc takes off from where it is and lands exactly on the platter
        const dr = d.getBoundingClientRect()
        const vr = v.getBoundingClientRect()
        const s0 = dr.width / vr.width
        const dx = vr.left + vr.width / 2 - (dr.left + dr.width / 2)
        const dy = vr.top + vr.height / 2 - (dr.top + dr.height / 2)
        const delta = 200 + ((((k.angle - 80 - 200) % 360) + 360) % 360)
        const rEnd = 80 + delta
        const lift = Math.min(110, Math.hypot(dx, dy) * 0.22)
        f = d.cloneNode(true) as HTMLElement
        f.classList.add('flyer')
        f.style.cssText = `left:${dr.left + dr.width / 2 - vr.width / 2}px;top:${dr.top + dr.height / 2 - vr.height / 2}px;width:${vr.width}px;height:${vr.height}px;inset:auto;border-radius:50%`
        root.current!.appendChild(f)
        d.style.visibility = 'hidden'
        const fl = f
        const T = (x: number, y: number, sc: number, r: number) => `translate(${x}px,${y}px) rotate(${r}deg) scale(${sc})`
        const shadow = (y: number, b: number, o: number) => `0 ${y}px ${b}px rgba(0,0,0,${o})`
        fl.querySelector('i')?.animate([{ boxShadow: '0 0 0 0 var(--pink)' }, { boxShadow: '0 0 0 6px var(--pink)' }], { duration: 620, easing: 'ease-in', fill: 'forwards' })
        await anim(
          fl,
          [
            { transform: T(0, 0, s0, 80), boxShadow: shadow(8, 14, 0.3) },
            { transform: T(dx * 0.5, dy * 0.5 - lift, (s0 + 1) / 2 + 0.1, 80 + delta * 0.55), boxShadow: shadow(34, 44, 0.4), offset: 0.5 },
            { transform: T(dx, dy, 1.04, rEnd - 8), boxShadow: shadow(14, 22, 0.35), offset: 0.88 },
            { transform: T(dx, dy, 1, rEnd), boxShadow: shadow(0, 0, 0) },
          ],
          { duration: dragged ? 460 : 620, easing: 'cubic-bezier(.3,.7,.2,1)' },
        )
        stale()
        // hand-off in one frame: the flyer is already the record, so nothing visibly swaps
        vlabel.current.style.backgroundImage = `url(${track.cover})`
        v.getAnimations().forEach((x) => x.cancel())
        delete v.dataset.out
        v.classList.add('on')
        fl.remove()
        f = null
        // the machine takes the weight: platter dips, record settles
        pl?.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(6px) scale(.992)', offset: 0.35 }, { transform: 'translateY(0)' }], { duration: 480, easing: BACK })
        v.animate([{ transform: 'scale(1.025)' }, { transform: 'scale(.985)', offset: 0.45 }, { transform: 'none' }], { duration: 420, easing: BACK })
        // 3. sleeve (and the empty slot) go back into the crate
        d.getAnimations().forEach((x) => x.cancel())
        d.style.visibility = ''
        d.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 })
        const from = dragged ? s.style.transform : 'translateX(110px) rotate(3deg)'
        if (dragged) release(s)
        anim(s, [{ transform: from }, { transform: `rotate(${rz}deg)` }], { duration: dragged ? 700 : 600, easing: dragged ? BACK : 'cubic-bezier(.16,1,.3,1)' }).then(
          () => s.getAnimations().forEach((x) => x.cancel()),
          () => {},
        )
      }
      k.cur = i
      setNow(i)
      setTitle(track.title)
      setArtist(ARTIST)
      remember({ s: track.title, t: 0 })
      if (track.src) {
        a.src = track.src
        a.currentTime = 0 // a restored start position must not carry over to a new record
        a.playbackRate = 1
        a.preservesPitch = false
      } else a.removeAttribute('src')
      play(true) // the tonearm drops right as the record lands (silent mode spins anyway)
    } catch {
      /* superseded or unmounted mid-sequence */
    } finally {
      if (my === ld.current.run) {
        f?.remove()
        s.classList.remove('busy')
        if (s.classList.contains('drag')) release(s)
      }
    }
  }

  /** Welcome back: the last record is already on the platter, paused where it stopped. */
  function restore(i: number, t?: number) {
    const k = ctl.current
    const a = aud.current
    const track = tracksRef.current[i]
    if (!a || !track || !refs.vinyl.current || !refs.vlabel.current || hasRecord()) return
    k.cur = i
    refs.vlabel.current.style.backgroundImage = `url(${track.cover})`
    refs.vinyl.current.classList.add('on')
    setNow(i)
    setTitle(track.title)
    setArtist(ARTIST)
    if (track.src) {
      a.src = track.src
      a.preservesPitch = false
      if (t)
        try {
          a.currentTime = t
        } catch {
          /* seeks before metadata are best effort */
        }
    }
    setState(t ? 'welcome back · right where you left it' : 'welcome back · ready when you are')
  }

  function toggle() {
    const k = ctl.current
    if (!hasRecord()) {
      const s = sleeves()[k.cur]
      if (s) loadRecord(k.cur, s)
      return
    }
    play(!k.on)
  }

  function next() {
    const k = ctl.current
    const n = tracksRef.current.length
    if (!n) return
    const j = hasRecord() ? (k.cur + 1) % n : k.cur
    const s = sleeves()[j]
    if (s) loadRecord(j, s)
  }

  async function climb() {
    const k = ctl.current
    if (innerWidth < 768 || reducedMotion()) return
    const M = root.current
    const mm = M?.querySelector<HTMLElement>('#mm')
    const b = mmBody.current
    const tt = refs.tt.current
    const rider = refs.rider.current
    if (!M || !mm || !b || !tt || !rider) return
    const run = ++k.run
    const say = (t: string) => {
      if (run !== k.run || !k.alive) throw 0
      if (mmCap.current) mmCap.current.textContent = t
    }
    if (!hasRecord()) await loadRecord(0, sleeves()[0])
    if (run !== k.run || !k.alive) return
    stopDance()
    k.climbing = true
    document.body.dataset.show = '' // the idle knock waits for the end of the act
    mm.style.visibility = ''
    mm.getAnimations().forEach((x) => x.cancel())
    mm.style.transform = ''
    rider.classList.remove('on')
    M.querySelectorAll('.splat').forEach((x) => x.remove())
    const mr = M.getBoundingClientRect()
    const tr = tt.getBoundingClientRect()
    const br0 = mm.getBoundingClientRect()
    const edge = tr.right - br0.left + 10
    const a = aud.current
    try {
      const act = (key: string, p: Pose) => { if (mm.classList.contains('has-3d')) gagPose(key, p) }
      const at = (x: number, y: number, more = '') => `translate(${x}px,${y}px) ${more}`
      const sq = (...f: string[]) => mm.animate(f.map((scale) => ({ scale })), { duration: 420, easing: 'ease-out' })
      mm.style.transformOrigin = '50% 100%'
      say('Walks up to the turntable.')
      act('gag:climb', 'walkOff')
      face(mm, edge < 0 ? -1 : 1)
      await anim(mm, [{ transform: 'none' }, { transform: at(edge, 0) }], { duration: Math.max(1100, Math.abs(edge) / 0.22), easing: 'cubic-bezier(.3,.1,.7,.9)' })
      for (const [h, txt] of [[-90, 'Jumps… not high enough.'], [-140, 'Jumps again… nope. Grumbles, kicks the plinth.']] as [number, string][]) {
        say(txt)
        face(mm, -1, 40)
        act('gag:climb', 'stareTry')
        await sq('1 1', '1.14 .8').finished
        void sq('1.14 .8', '.9 1.12', '1 1')
        await anim(mm, [{ transform: at(edge, 0), easing: 'cubic-bezier(.2,.8,.4,1)' }, { transform: at(edge, h), offset: 0.5, easing: 'cubic-bezier(.6,0,.8,.2)' }, { transform: at(edge, 0) }], { duration: 650 })
        await sq('1.24 .72', '.95 1.06', '1 1').finished
      }
      say('Kicks the plinth.')
      act('gag:climb', 'footFlick')
      await wait(420)
      tt.animate([{ transform: 'none' }, { transform: 'translate(-9px,2px)' }, { transform: 'translate(5px,-1px)' }, { transform: 'none' }], { duration: 300, easing: 'ease-out', composite: 'add' })
      await wait(620)
      say('Big run-up… she made it!')
      act('gag:climbhop', 'idle')
      await sq('1 1', '1.2 .7').finished
      const pr = rider.getBoundingClientRect()
      // slot centre-bottom (her feet) onto the rider's spot
      const px = pr.left + pr.width / 2 - (br0.left + br0.width / 2), py = pr.top + pr.height * 0.7 - br0.bottom
      void sq('1.2 .7', '.88 1.14', '1 1')
      await anim(mm, [{ transform: at(edge, 0), easing: 'cubic-bezier(.2,.7,.5,1)' }, { transform: at((edge + px) / 2, Math.min(0, py) - 150), offset: 0.55, easing: 'cubic-bezier(.5,0,.85,.45)' }, { transform: at(px, py, 'scale(.72)') }], { duration: 850 }) // a little smaller up there: her head stays under the menu
      void sq('1.22 .74', '.94 1.08', '1 1')
      if (!k.on) play(true)
      say('Spinning with the record… the music speeds up…')
      act('gag:climb', 'flail')
      // she turns with the platter, faster and faster, and leans out as it pulls her
      let deg = 0, last = performance.now()
      const whirl = () => {
        const now = performance.now()
        deg += (now - last) * 0.06 * Math.min(8, k.target)
        last = now
        if (run !== k.run || !k.alive || !whirling) return
        mm.dataset.uyaw = String(deg)
        requestAnimationFrame(whirl)
      }
      let whirling = true
      whirl()
      try {
        for (let n = 1; n <= 8; n++) {
          k.target = 1 + n * 0.55
          if (a) a.playbackRate = Math.min(2.4, 1 + n * 0.17)
          await anim(mm, [{ rotate: `${(n % 2 ? 1 : -1) * n * 1.6}deg` }], { duration: 420, easing: 'ease-in-out' })
          if (n === 5) say("…faster… FASTER… she can't hold on!")
          else if (run !== k.run || !k.alive) throw 0
        }
      } finally {
        whirling = false
      }
      say('LAUNCHED!')
      face(mm, 0)
      const wall = mr.right - br0.right, D = Math.max(80, wall - px), ms = Math.min(900, Math.max(420, D / 1.7)), hit = Math.min(-40, py - 30)
      const kf: Keyframe[] = []
      for (let t = 0; t <= 1.0001; t += 0.1) kf.push({ transform: at(px + D * t, py + (hit - py) * t - 620 * t * (1 - t), `rotate(${720 * t}deg) scale(${0.72 + 0.28 * t})`), transformOrigin: '50% 50%' })
      await anim(mm, kf, { duration: ms })
      const flat = 'scale(.3,1.18)'
      const spl = document.createElement('i')
      spl.className = 'splat'
      spl.style.top = br0.top - mr.top + hit + br0.height / 2 - 45 + 'px'
      M.appendChild(spl)
      document.querySelector('main')?.animate([{ transform: 'none' }, { transform: 'translate(12px,2px)' }, { transform: 'translate(-6px,-1px)' }, { transform: 'none' }], { duration: 320, easing: 'ease-out' })
      say('SPLAT against the wall. Slides down… slowly…')
      k.target = 1
      if (a) a.playbackRate = 1
      const o = '100% 50%'
      await anim(mm, [{ transform: at(wall, hit, 'scale(.16,1.3)'), transformOrigin: o }, { transform: at(wall, hit, 'scale(.36,1.12)'), transformOrigin: o, offset: 0.3 }, { transform: at(wall, hit, flat), transformOrigin: o }], { duration: 750 })
      // down the wall to her own spot on the floor, then she pops back into shape
      await anim(mm, [{ transform: at(wall, hit, flat), transformOrigin: o }, { transform: at(wall, 0, 'scale(.45,1.05)'), transformOrigin: o }], { duration: 1500, easing: 'cubic-bezier(.5,0,.9,.6)' })
      say('Wobbles up, dizzy stars. Tries again? (↻)')
      act('gag:climb', 'rubHead')
      await anim(mm, [{ transform: at(wall, 0, 'scale(.45,1.05)'), transformOrigin: o }, { transform: at(0, 0, 'scale(1.16,.84)'), transformOrigin: o, offset: 0.55 }, { transform: at(0, 0, 'scale(1)'), transformOrigin: o }], { duration: 520, easing: 'cubic-bezier(.34,1.56,.64,1)' })
      mm.getAnimations().forEach((x) => x.cancel())
      mm.style.transformOrigin = '50% 100%'
      await anim(mm, [{ rotate: '-7deg' }, { rotate: '6deg' }, { rotate: '-4deg' }, { rotate: '0deg' }], { duration: 1500, easing: 'ease-in-out', fill: 'none' })
    } catch {
      /* superseded by another run, or unmounted */
    } finally {
      if (run === k.run) {
        k.climbing = false
        delete document.body.dataset.show
        k.target = k.on ? 1 : 0
        mm.getAnimations().forEach((x) => x.cancel())
        mm.style.transformOrigin = ''
        face(mm, 0)
        if (k.alive && mm.classList.contains('has-3d')) setPose('idle')
        if (a) a.playbackRate = 1
      }
    }
  }

  /* ---------- scratch: a hand on the record; a fast flick backwards spins to the next one ---------- */
  const angleOf = (e: RPointerEvent<HTMLElement>) => {
    const r = refs.disk.current!.getBoundingClientRect()
    return (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI
  }
  function scratchEnd(fling: boolean) {
    const s = sc.current
    const k = ctl.current
    if (!s.on) return
    s.on = false
    k.hold = false
    root.current?.classList.remove('scratch')
    const a = aud.current
    if (a && !k.climbing) a.playbackRate = 1
    k.speed = clamp(s.v / 0.2, -12, 12)
    if (fling && s.v < -0.7) next()
  }
  const scratch: Scratch = {
    onPointerDown(e) {
      const k = ctl.current
      if (e.button !== 0 || k.climbing || !hasRecord()) return
      e.currentTarget.setPointerCapture(e.pointerId)
      Object.assign(sc.current, { on: true, last: angleOf(e), t: e.timeStamp, v: 0 })
      k.hold = true
      root.current?.classList.add('scratch')
    },
    onPointerMove(e) {
      const s = sc.current
      if (!s.on) return
      const ang = angleOf(e)
      let d = ang - s.last
      if (d > 180) d -= 360
      if (d < -180) d += 360
      s.last = ang
      const dt = Math.max(1, e.timeStamp - s.t)
      s.t = e.timeStamp
      ctl.current.angle += d
      s.v += (d / dt - s.v) * 0.5
    },
    onPointerUp: () => scratchEnd(true),
    onPointerCancel: () => scratchEnd(false),
  }

  /* ---------- crate: sleeves have weight when dragged; drop one on the platter to play it ---------- */
  function dragTick() {
    const g = dg.current
    if (!g.on || !g.s) return
    const calm = reducedMotion()
    const px = g.x
    g.x += (g.tx - g.x) * (calm ? 1 : 0.3)
    g.y += (g.ty - g.y) * (calm ? 1 : 0.3)
    g.tilt += ((calm ? 0 : clamp((g.x - px) * 0.9, -16, 16)) - g.tilt) * 0.25
    g.s.style.transform = `translate(${g.x}px,${g.y}px) rotate(${g.tilt}deg) ${g.base}`
    g.raf = requestAnimationFrame(dragTick)
  }
  // move/up are followed on window (no pointer capture), so a plain press still clicks the cover button
  function sleeveDown(e: RPointerEvent<HTMLDivElement>, i: number) {
    const s = e.currentTarget
    if (e.button !== 0 || (e.target as HTMLElement).closest('.flipb,.back') || !wide() || s.classList.contains('busy') || dg.current.s) return
    Object.assign(dg.current, { i, s, id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0, tx: 0, ty: 0, tilt: 0, on: false, over: false })
    addEventListener('pointermove', win.move)
    addEventListener('pointerup', win.up)
    addEventListener('pointercancel', win.up)
  }
  function sleeveMove(e: PointerEvent) {
    const g = dg.current
    const s = g.s
    if (!s || g.id !== e.pointerId) return
    const dx = e.clientX - g.x0
    const dy = e.clientY - g.y0
    if (!g.on) {
      if (Math.hypot(dx, dy) < 7) return
      g.on = true
      const base = getComputedStyle(s).transform
      g.base = base === 'none' ? '' : base
      s.classList.add('drag')
      setFlip(-1)
      g.raf = requestAnimationFrame(dragTick)
    }
    g.tx = dx
    g.ty = dy
    const pr = refs.platter.current?.getBoundingClientRect()
    g.over = !!pr && e.clientX > pr.left && e.clientX < pr.right && e.clientY > pr.top && e.clientY < pr.bottom
    refs.platter.current?.classList.toggle('hot', g.over)
  }
  function sleeveUp(e: PointerEvent) {
    const g = dg.current
    const s = g.s
    if (!s || g.id !== e.pointerId) return
    g.s = null
    removeEventListener('pointermove', win.move)
    removeEventListener('pointerup', win.up)
    removeEventListener('pointercancel', win.up)
    cancelAnimationFrame(g.raf)
    refs.platter.current?.classList.remove('hot')
    if (!g.on) return // a plain press: the cover button handles the click
    g.on = false
    if (e.type === 'pointerup' && g.over) {
      api.current.loadRecord(g.i, s, true)
      return
    }
    // dropped anywhere else: it swings back into the crate with a little bump
    const from = s.style.transform
    release(s)
    anim(s, [{ transform: from }, { transform: `rotate(${s.dataset.r}deg)` }], { duration: reducedMotion() ? 1 : 650, easing: BACK }).then(
      () => s.getAnimations().forEach((x) => x.cancel()),
      () => {},
    )
  }

  // The component's imperative parts see the latest closures through this handle.
  const api = useRef({ play, loadRecord, climb, broken, restore, beat, stopDance, next, sleeveMove, sleeveUp })
  api.current = { play, loadRecord, climb, broken, restore, beat, stopDance, next, sleeveMove, sleeveUp }

  useEffect(() => {
    setReduced(reducedMotion())
    const m = recall()
    if (m.v !== undefined) setVol(m.v)
  }, [])

  // volume: Web Audio gain when available, the element's own volume otherwise
  useEffect(() => {
    ctl.current.vol = vol
    if (!ctl.current.on) setGain(vol)
    else setGain(vol, 0.03)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vol])

  useEffect(() => {
    const el = head.current
    if (!el) return
    const io = new IntersectionObserver((es) => es.forEach((x) => x.isIntersecting && setSplit(true)), { threshold: 0.3 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    const sec = root.current
    if (!sec || playing) return
    let off = () => {}
    let sleeping = false
    const stop = () => {
      if (!sleeping) return
      sleeping = false
      setAsleep(false)
      if (getPose() === 'sleepTurntable') setPose('idle')
    }
    const start = () => {
      // she dozes only until the first play, never again after a pause
      if (sleeping || !mascotOn() || getTrip().musicPlayed || !isSleepy()) return
      sleeping = true
      setAsleep(true)
      gagPose('gag:music', 'sleepTurntable')
    }
    let r = 0
    const check = () => {
      if (r >= 0.5) start()
      else if (r < 0.15) stop()
    }
    const io = new IntersectionObserver((es) => {
      const e = es[es.length - 1]
      r = e.intersectionRect.height / (Math.min(e.boundingClientRect.height, innerHeight) || 1)
      check()
    }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20) })
    io.observe(sec)
    // the model may finish loading after she is already in view
    const offOn = onMascotOn((on) => (on ? check() : stop()))
    off = () => {
      io.disconnect()
      offOn()
    }
    return () => {
      off()
      stop()
    }
  }, [playing])

  // While she sleeps on the platter, her normal spot steps aside so the stage picks the platter slot.
  useEffect(() => {
    const el = mmSlot.current
    if (!el) return
    if (asleep) el.setAttribute('data-away', '')
    else el.removeAttribute('data-away')
  }, [asleep])

  // Track list: failure keeps the mockup sleeves, which play in silent mode.
  useEffect(() => {
    const ac = new AbortController()
    ;(async () => {
      try {
        const r = await fetch('/api/songs', { signal: ac.signal })
        if (!r.ok) return
        const d = (await r.json()) as { songs?: unknown }
        const files = Array.isArray(d.songs) ? d.songs.filter((s): s is string => typeof s === 'string') : []
        if (!files.length) return
        setTracks(toTracks(files))
        setLive(true)
      } catch {
        /* keep the fallback crate */
      } finally {
        if (!ac.signal.aborted) setReady(true)
      }
    })()
    return () => ac.abort()
  }, [])

  // Once the crate is known: put the last record back on, or say the room is offline.
  useEffect(() => {
    if (!ready) return
    const m = recall()
    const i = m.s ? tracksRef.current.findIndex((t) => t.title === m.s) : -1
    if (i >= 0) api.current.restore(i, m.t)
    else if (!live) setArtist('no signal tonight · the records still spin ♡')
  }, [ready, live])

  // A turned-over sleeve goes back on Escape or a press anywhere else.
  useEffect(() => {
    if (flip < 0) return
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setFlip(-1)
    const down = (e: PointerEvent) => !(e.target as HTMLElement | null)?.closest?.('#music .sleeve.flip') && setFlip(-1)
    addEventListener('keydown', key)
    addEventListener('pointerdown', down)
    return () => {
      removeEventListener('keydown', key)
      removeEventListener('pointerdown', down)
    }
  }, [flip])

  // Spin, rpm, tonearm, progress and the beat, all recomputed from the audio element each frame.
  useEffect(() => {
    const k = ctl.current
    k.alive = true
    const a = aud.current!
    const calm = reducedMotion()
    const onEnd = () => {
      api.current.play(false)
      remember({ t: 0 })
      setState('side over · pick another')
    }
    const onErr = () => {
      if (a.error && a.error.code !== MediaError.MEDIA_ERR_ABORTED) api.current.broken()
    }
    const onWait = () => k.on && setState('loading the groove…')
    const onPlaying = () => {
      setState('now playing')
      setDuds((d) => {
        if (!d.has(k.cur)) return d
        const n = new Set(d)
        n.delete(k.cur)
        return n
      })
    }
    const onHide = () => {
      if (a.getAttribute('src') && a.currentTime) remember({ t: a.currentTime })
    }
    a.addEventListener('ended', onEnd)
    a.addEventListener('error', onErr)
    a.addEventListener('waiting', onWait)
    a.addEventListener('playing', onPlaying)
    addEventListener('pagehide', onHide)
    let last = performance.now()
    let raf = 0
    let seen = true
    const rot = (t: number) => {
      raf = 0
      if (!seen) return
      raf = requestAnimationFrame(rot)
      const dt = Math.min(50, t - last)
      last = t
      const { disk, rpm, tarm, tcur, tdur, tbar, beam } = refs
      if (k.hold) {
        // the hand sets the speed; a still hand drags the sound down
        const s = sc.current
        if (t - s.t > 80) s.v *= 0.85
        k.speed = s.v / 0.2
        if (k.on && !k.climbing && a.getAttribute('src')) a.playbackRate = clamp(Math.abs(k.speed), 0.25, 3)
      } else {
        k.speed += (k.target - k.speed) * 0.04
        k.angle += k.speed * dt * 0.2
      }
      if (disk.current) disk.current.style.transform = `rotate(${k.angle}deg)`
      if (rpm.current) rpm.current.textContent = Math.abs(k.speed) < 0.2 ? '33⅓' : String(Math.round(33.3 * k.speed))
      if (k.on && a.duration && tarm.current) tarm.current.style.rotate = 20 + (8 * a.currentTime) / a.duration + 'deg'
      if (tcur.current) tcur.current.textContent = fmt(a.currentTime)
      if (tdur.current) tdur.current.textContent = fmt(a.duration)
      if (tbar.current) tbar.current.style.width = (a.duration ? (a.currentTime / a.duration) * 100 : 0) + '%'
      const fr = sp.read(t)
      if (beam.current) beam.current.style.opacity = !k.on ? '0' : calm ? '.45' : String(Math.min(1, 0.22 + fr.level * 1.5 + fr.bass * 0.35))
      if (fr.beat && k.on) api.current.beat(t)
    }
    const el = root.current
    // the loop only runs while the section is on screen; everything it draws is recomputed from the audio element
    const io = new IntersectionObserver((es) => {
      seen = es[0].isIntersecting
      if (seen) {
        dance.current.yielded = false
        if (!raf) {
          last = performance.now()
          raf = requestAnimationFrame(rot)
        }
      } else api.current.stopDance()
    })
    if (el) io.observe(el)
    raf = requestAnimationFrame(rot)
    return () => {
      onHide()
      k.alive = false
      k.run++
      delete document.body.dataset.show
      io.disconnect()
      cancelAnimationFrame(raf)
      cancelAnimationFrame(dg.current.raf)
      removeEventListener('pointermove', win.move)
      removeEventListener('pointerup', win.up)
      removeEventListener('pointercancel', win.up)
      clearTimeout(k.timer)
      a.removeEventListener('ended', onEnd)
      a.removeEventListener('error', onErr)
      a.removeEventListener('waiting', onWait)
      a.removeEventListener('playing', onPlaying)
      removeEventListener('pagehide', onHide)
      a.pause()
      api.current.stopDance()
      sp.ghost = false
      el?.querySelectorAll('.flyer,.splat').forEach((x) => x.remove())
      an.current = null
      k.gain = null
      k.actx?.close().catch(() => {})
      k.actx = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const pick = (j: number) => {
    const s = sleeves()[j]
    if (s) api.current.loadRecord(j, s)
  }

  return (
    <section id="music" ref={root} className={playing ? 'playing' : undefined}>
      <div className="seam" aria-hidden="true" />
      <div className="floor" />
      <div className="mu-head">
        <h2 className={split ? 'split in' : 'split'} ref={head} aria-label="music">
          {[...'music'].map((ch, i) => (
            <span className="ch" key={i} aria-hidden="true">
              <i style={{ transitionDelay: `${i * 45}ms` }}>{ch}</i>
            </span>
          ))}
        </h2>
      </div>
      <Turntable
        refs={refs}
        spec={sp}
        title={title}
        artist={artist}
        state={state}
        playing={playing}
        vol={vol}
        onVol={(v) => {
          setVol(v)
          remember({ v })
        }}
        onToggle={() => toggle()}
        onNext={() => api.current.next()}
        scratch={scratch}
      >
        {asleep && <MascotSlot id="mms" w={390} h={380} shot="full" caption="Asleep on the platter…" />}
      </Turntable>
      <div className="crate" id="crate">
        {tracks.map((t, i) => (
          <div
            className={'sleeve' + (flip === i ? ' flip' : '') + (now === i ? ' cur' : '') + (duds.has(i) ? ' dud' : '')}
            key={`${i}-${t.title}`}
            data-r={ROT[i % ROT.length]}
            style={{ bottom: `${6 + i * 13}vh`, '--r': `${ROT[i % ROT.length]}deg` } as CSSProperties}
            onPointerDown={(e) => sleeveDown(e, i)}
          >
            <span className="tag">{t.title}</span>
            <div className="disc">
              <i style={{ backgroundImage: `url(${t.cover})` }} />
            </div>
            <div className="card">
              <button type="button" className="face cover" style={{ backgroundImage: `url(${t.cover})` }} aria-label={`put on ${t.title}`} onClick={() => pick(i)} />
              <div className="face back" inert={flip !== i}>
                <b>{t.title}</b>
                <small>{ARTIST}</small>
                <ol>
                  {tracks.map((u, j) => (
                    <li key={j}>
                      <button type="button" className={now === j ? 'on' : undefined} onClick={() => pick(j)}>
                        <span>{(j < 3 ? 'a' : 'b') + ((j % 3) + 1)}</span>
                        {u.title}
                      </button>
                    </li>
                  ))}
                </ol>
                <em>33⅓ rpm · handle with love ♡</em>
              </div>
            </div>
            {duds.has(i) && <span className="scr">scratched</span>}
            <button type="button" className="flipb" aria-pressed={flip === i} aria-label={`flip ${t.title} to read the back`} onClick={() => setFlip((f) => (f === i ? -1 : i))}>
              ↺
            </button>
          </div>
        ))}
      </div>
      <MascotSlot id="mm" w={200} h={470} caption="Eyes the turntable…" slotRef={mmSlot} bodyRef={mmBody} captionRef={mmCap} style={{ right: 0, bottom: 'calc(5vh + 56px)' }} />
      {!reduced && (
        <button className="glass" id="climb" type="button" onClick={() => api.current.climb()}>
          let her try to climb ↻
        </button>
      )}
      <audio id="aud" preload="none" ref={aud} />
    </section>
  )
}
