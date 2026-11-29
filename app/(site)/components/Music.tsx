'use client'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { ARTIST, FALLBACK_TRACKS, toTracks, type Track } from '../content/songs'
import { anim, reducedMotion, wait } from '../lib/motion'
import { getPose, setPose } from '../mascot/director'
import { mascotOn, onMascotOn } from '../mascot/presence'
import { getTrip, isSleepy, markTrip } from '../mascot/trip'
import MascotSlot from './MascotSlot'
import Turntable, { type TurntableRefs } from './Turntable'
import '../styles/sections/music.css'

const ROT = [6, -4, 3, -7, 5]
const fmt = (t: number) => (isFinite(t) ? Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0') : '0:00')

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
}

export default function Music() {
  const root = useRef<HTMLElement>(null)
  const head = useRef<HTMLHeadingElement>(null)
  const aud = useRef<HTMLAudioElement>(null)
  const mmBody = useRef<HTMLDivElement>(null)
  const mmSlot = useRef<HTMLElement | null>(null)
  const mmCap = useRef<HTMLDivElement>(null)
  const [asleep, setAsleep] = useState(false) // sleepy visit: she lies on the turntable until a song plays
  const an = useRef<AnalyserNode | null>(null)
  const refs: TurntableRefs = {
    tt: useRef(null),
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
  const ctl = useRef<Ctl>({ angle: 0, speed: 0, target: 0, on: false, cur: 0, run: 0, alive: true, timer: 0, actx: null })
  const tracksRef = useRef<Track[]>(FALLBACK_TRACKS)
  const ld = useRef<{ run: number; undo: (() => void) | null }>({ run: 0, undo: null })

  const [split, setSplit] = useState(false)
  const [tracks, setTracks] = useState<Track[]>(FALLBACK_TRACKS)
  const [live, setLive] = useState(false)
  const [reduced, setReduced] = useState(false)
  const [title, setTitle] = useState('pick a record')
  const [artist, setArtist] = useState('from the crate on the left ←')
  const [state, setState] = useState('no record')
  const [playing, setPlaying] = useState(false)
  tracksRef.current = tracks

  const sleeves = () => [...(root.current?.querySelectorAll<HTMLElement>('.sleeve') ?? [])]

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
      src.connect(node)
      node.connect(ctx.destination)
      k.actx = ctx
      an.current = node
    } catch {
      /* no Web Audio: playback still works, visualiser stays idle */
    }
  }

  function play(on: boolean) {
    const k = ctl.current
    const a = aud.current
    const tarm = refs.tarm.current
    if (!a || !tarm || !refs.vinyl.current?.classList.contains('on')) return
    clearTimeout(k.timer)
    if (on) {
      ensureAudio()
      k.actx?.resume().catch(() => {})
      tarm.style.rotate = '20deg'
      k.timer = window.setTimeout(() => {
        if (tracksRef.current[k.cur]?.src) {
          a.play().catch(() => {})
          markTrip({ musicPlayed: true })
        }
        k.target = 1
      }, 650)
    } else {
      a.pause()
      k.target = 0
      tarm.style.rotate = '-8deg'
    }
    k.on = on
    setPlaying(on)
    setState(on ? 'now playing' : 'paused')
  }

  async function loadRecord(i: number, s: HTMLElement) {
    const k = ctl.current
    const track = tracksRef.current[i]
    const a = aud.current
    const { vinyl, vlabel, tarm } = refs
    if (!track || !a || !vinyl.current || !vlabel.current || !tarm.current || !k.alive || s.classList.contains('busy')) return
    const v = vinyl.current
    const pl = refs.tt.current?.querySelector<HTMLElement>('.platter') ?? null
    const calm = reducedMotion()
    const rz = s.dataset.r
    const d = s.querySelector<HTMLElement>('.disc')!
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
    }
    ld.current.undo = undo
    s.classList.add('busy')
    try {
      play(false)
      k.speed = 0
      tarm.current.style.rotate = '-8deg'
      if (calm) {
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
        // 1. the sleeve eases out and the record slides from it, with speed left over
        const dw = d.offsetWidth
        const cur = getComputedStyle(d).transform
        const sc0 = getComputedStyle(s).transform
        anim(s, [{ transform: sc0 === 'none' ? `rotate(${rz}deg)` : sc0 }, { transform: 'translateX(110px) rotate(3deg)' }], { duration: 240, easing: 'cubic-bezier(.16,1,.3,1)' }).catch(() => {})
        await anim(d, [{ transform: cur }, { transform: `translateX(${dw * 0.92}px) rotate(80deg)` }], { duration: 230, easing: 'cubic-bezier(.4,.2,.9,.9)' })
        stale()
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
          { duration: 620, easing: 'cubic-bezier(.3,.7,.2,1)' },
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
        pl?.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(6px) scale(.992)', offset: 0.35 }, { transform: 'translateY(0)' }], { duration: 480, easing: 'cubic-bezier(.34,1.56,.64,1)' })
        v.animate([{ transform: 'scale(1.025)' }, { transform: 'scale(.985)', offset: 0.45 }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.34,1.56,.64,1)' })
        // 3. sleeve (and the empty slot) go back into the crate
        d.getAnimations().forEach((x) => x.cancel())
        d.style.visibility = ''
        d.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 })
        anim(s, [{ transform: 'translateX(110px) rotate(3deg)' }, { transform: `rotate(${rz}deg)` }], { duration: 600, easing: 'cubic-bezier(.16,1,.3,1)' }).then(
          () => s.getAnimations().forEach((x) => x.cancel()),
          () => {},
        )
      }
      k.cur = i
      setTitle(track.title)
      setArtist(ARTIST)
      if (track.src) {
        a.src = track.src
        a.playbackRate = 1
        a.preservesPitch = false
        play(true) // the tonearm drops right as the record lands
      } else {
        a.removeAttribute('src')
        setState('paused')
      }
    } catch {
      /* superseded or unmounted mid-sequence */
    } finally {
      if (my === ld.current.run) {
        f?.remove()
        s.classList.remove('busy')
      }
    }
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
    if (!refs.vinyl.current?.classList.contains('on')) await loadRecord(0, sleeves()[0])
    if (run !== k.run || !k.alive) return
    mm.style.visibility = ''
    mm.getAnimations().forEach((x) => x.cancel())
    rider.classList.remove('on')
    M.querySelectorAll('.splat').forEach((x) => x.remove())
    const mr = M.getBoundingClientRect()
    const tr = tt.getBoundingClientRect()
    const br0 = mm.getBoundingClientRect()
    const edge = tr.right - br0.left + 10
    const a = aud.current
    try {
      say('Walks up to the turntable.')
      await anim(mm, [{ transform: 'none' }, { transform: `translateX(${edge}px)` }], { duration: 900, easing: 'ease-in-out' })
      for (const [h, txt] of [[-90, 'Jumps… not high enough.'], [-140, 'Jumps again… nope. Grumbles, kicks the plinth.']] as [number, string][]) {
        say(txt)
        await anim(
          mm,
          [{ transform: `translateX(${edge}px)` }, { transform: `translateX(${edge}px) translateY(${h}px)`, easing: 'cubic-bezier(.2,.8,.4,1)' }, { transform: `translateX(${edge}px)` }],
          { duration: 650 },
        )
        await anim(b, [{ transform: 'scale(1.3,.7)' }, { transform: 'none' }], { duration: 300, easing: 'ease-out' })
      }
      say('Big run-up… she made it!')
      await anim(b, [{ transform: 'none' }, { transform: 'scale(1.25,.65)' }], { duration: 260 })
      const pr = rider.getBoundingClientRect()
      await anim(
        mm,
        [
          { transform: `translateX(${edge}px)` },
          { transform: `translate(${pr.left - br0.left}px,${pr.top - br0.top - 160}px)`, offset: 0.6 },
          { transform: `translate(${pr.left - br0.left}px,${pr.top - br0.top}px)` },
        ],
        { duration: 700, easing: 'ease-out' },
      )
      b.getAnimations().forEach((x) => x.cancel())
      mm.style.visibility = 'hidden'
      rider.classList.add('on')
      if (!k.on) play(true)
      say('Spinning with the record… the music speeds up…')
      for (let n = 1; n <= 8; n++) {
        k.target = 1 + n * 0.55
        if (a) a.playbackRate = Math.min(2.4, 1 + n * 0.17)
        await wait(420)
        if (n === 5) say("…faster… FASTER… she can't hold on!")
      }
      say('LAUNCHED!')
      const rr = rider.getBoundingClientRect()
      rider.classList.remove('on')
      const fl = document.createElement('div')
      fl.className = 'flyer'
      fl.innerHTML = '<div class="m" style="position:static"><div class="body" style="--w:90px;--h:170px;border-color:#fef0f4;color:#fef0f4">mascot</div></div>'
      fl.style.cssText = `left:${rr.left}px;top:${rr.top - 80}px`
      M.appendChild(fl)
      try {
        let x = 0
        let y = 0
        let r = 0
        const vx = 34
        let vy = -14
        const wallX = mr.right - 94
        await new Promise<void>((res) => {
          const f = () => {
            vy += 0.9
            x += vx
            y += vy
            r += 24
            fl.style.transform = `translate(${x}px,${y}px) rotate(${r}deg)`
            if (rr.left + x >= wallX || !k.alive || run !== k.run) res()
            else requestAnimationFrame(f)
          }
          f()
        })
        const sp = document.createElement('i')
        sp.className = 'splat'
        sp.style.top = rr.top - 80 + y - mr.top + 60 + 'px'
        M.appendChild(sp)
        say('SPLAT against the wall. Slides down… slowly…')
        k.target = 1
        if (a) a.playbackRate = 1
        const X = wallX - rr.left
        await anim(
          fl,
          [
            { transform: `translate(${X}px,${y}px) scale(.35,1.3)`, transformOrigin: '100% 50%' },
            { transform: `translate(${X}px,${y}px) scale(.35,1.3)`, transformOrigin: '100% 50%' },
          ],
          { duration: 700 },
        )
        const floorY = mr.bottom - 210 - (rr.top - 80)
        await anim(
          fl,
          [
            { transform: `translate(${X}px,${y}px) scale(.35,1.3)`, transformOrigin: '100% 50%' },
            { transform: `translate(${X}px,${floorY}px) scale(.6,1.1)`, transformOrigin: '100% 50%' },
          ],
          { duration: 1800, easing: 'cubic-bezier(.5,0,.9,.6)' },
        )
      } finally {
        fl.remove()
      }
      mm.getAnimations().forEach((x) => x.cancel())
      mm.style.visibility = ''
      say('Wobbles up, dizzy stars. Tries again? (↻)')
      await anim(b, [{ transform: 'rotate(-12deg)' }, { transform: 'rotate(10deg)' }, { transform: 'rotate(-6deg)' }, { transform: 'none' }], { duration: 1200 })
    } catch {
      /* superseded by another run, or unmounted */
    }
  }

  // The component's imperative parts see the latest closures through this handle.
  const api = useRef({ play, loadRecord, climb })
  api.current = { play, loadRecord, climb }

  useEffect(() => setReduced(reducedMotion()), [])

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
      setPose('sleepTurntable')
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

  // Track list: failure keeps the mockup sleeves with play disabled.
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
      }
    })()
    return () => ac.abort()
  }, [])

  // Spin, rpm, tonearm and progress, all recomputed from the audio element each frame.
  useEffect(() => {
    const k = ctl.current
    k.alive = true
    const a = aud.current!
    const onEnd = () => api.current.play(false)
    a.addEventListener('ended', onEnd)
    let last = performance.now()
    let raf = 0
    let seen = true
    const rot = (now: number) => {
      raf = 0
      if (!seen) return
      raf = requestAnimationFrame(rot)
      const dt = Math.min(50, now - last)
      last = now
      k.speed += (k.target - k.speed) * 0.04
      k.angle += k.speed * dt * 0.2
      const { disk, rpm, tarm, tcur, tdur, tbar } = refs
      if (disk.current) disk.current.style.transform = `rotate(${k.angle}deg)`
      if (rpm.current) rpm.current.textContent = k.speed < 0.2 ? '33⅓' : String(Math.round(33.3 * k.speed))
      if (k.on && a.duration && tarm.current) tarm.current.style.rotate = 20 + (8 * a.currentTime) / a.duration + 'deg'
      if (tcur.current) tcur.current.textContent = fmt(a.currentTime)
      if (tdur.current) tdur.current.textContent = fmt(a.duration)
      if (tbar.current) tbar.current.style.width = (a.duration ? (a.currentTime / a.duration) * 100 : 0) + '%'
    }
    const el = root.current
    // the loop only runs while the section is on screen; everything it draws is recomputed from the audio element
    const io = new IntersectionObserver((es) => {
      seen = es[0].isIntersecting
      if (seen && !raf) { last = performance.now(); raf = requestAnimationFrame(rot) }
    })
    if (el) io.observe(el)
    raf = requestAnimationFrame(rot)
    return () => {
      k.alive = false
      k.run++
      io.disconnect()
      cancelAnimationFrame(raf)
      clearTimeout(k.timer)
      a.removeEventListener('ended', onEnd)
      a.pause()
      el?.querySelectorAll('.flyer,.splat').forEach((x) => x.remove())
      an.current = null
      k.actx?.close().catch(() => {})
      k.actx = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <section id="music" ref={root} className={playing ? 'playing' : undefined}>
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
      <Turntable refs={refs} an={an} title={title} artist={artist} state={state} playing={playing} disabled={!live} onToggle={() => api.current.play(!ctl.current.on)}>
        {asleep && <MascotSlot id="mms" w={390} h={380} shot="full" caption="Asleep on the platter…" />}
      </Turntable>
      <div className="crate" id="crate">
        {tracks.map((t, i) => (
          <div
            className="sleeve"
            key={`${i}-${t.title}`}
            data-r={ROT[i % ROT.length]}
            style={{ bottom: `${6 + i * 13}vh`, transform: `rotate(${ROT[i % ROT.length]}deg)` } as CSSProperties}
            onClick={(e) => api.current.loadRecord(i, e.currentTarget)}
          >
            <span className="tag">{t.title}</span>
            <div className="disc">
              <i style={{ backgroundImage: `url(${t.cover})` }} />
            </div>
            <div className="cover" style={{ backgroundImage: `url(${t.cover})` }} />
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
