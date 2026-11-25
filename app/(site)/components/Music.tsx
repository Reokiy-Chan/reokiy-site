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
      }, 900)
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
    if (!track || !a || !vinyl.current || !vlabel.current || !tarm.current || s.classList.contains('busy')) return
    const v = vinyl.current
    const all = sleeves()
    const calm = reducedMotion()
    all.forEach((x) => x.classList.add('busy'))
    const alive = () => {
      if (!k.alive) throw 0
    }
    try {
      play(false)
      tarm.current.style.rotate = '-8deg'
      if (v.classList.contains('on')) {
        if (!calm) await anim(v, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-40px) scale(1.05)', opacity: 0 }], { duration: 400 })
        alive()
        v.classList.remove('on')
        v.getAnimations().forEach((x) => x.cancel())
      }
      const rz = s.dataset.r
      const d = s.querySelector<HTMLElement>('.disc')!
      if (!calm) {
        // 1. the sleeve slides all the way out of the crate
        await anim(s, [{ transform: `rotate(${rz}deg)` }, { transform: 'translateX(240px) rotate(0deg)' }], { duration: 500, easing: 'cubic-bezier(.16,1,.3,1)' })
        alive()
        // 2. the record slides out of the sleeve
        await anim(d, [{ transform: 'none' }, { transform: 'translateX(92%) rotate(120deg)' }], { duration: 600, easing: 'cubic-bezier(.16,1,.3,1)' })
        alive()
        // 3. lifts off and flies to the platter
        const dr = d.getBoundingClientRect()
        const vr = v.getBoundingClientRect()
        const f = d.cloneNode(true) as HTMLElement
        f.classList.add('flyer')
        f.style.cssText = `left:${dr.left}px;top:${dr.top}px;width:${dr.width}px;height:${dr.height}px;inset:auto;border-radius:50%;box-shadow:0 30px 40px rgba(0,0,0,.45)`
        root.current!.appendChild(f)
        d.style.visibility = 'hidden'
        const dx = vr.left + vr.width / 2 - (dr.left + dr.width / 2)
        const dy = vr.top + vr.height / 2 - (dr.top + dr.height / 2)
        const sc = vr.width / dr.width
        try {
          await anim(
            f,
            [
              { transform: 'rotate(120deg)' },
              { transform: `translate(${dx * 0.45}px,${dy * 0.45 - 180}px) rotate(320deg) scale(${((1 + sc) / 2) * 1.15})`, offset: 0.5 },
              { transform: `translate(${dx}px,${dy - 30}px) rotate(470deg) scale(${sc * 1.04})`, offset: 0.85 },
              { transform: `translate(${dx}px,${dy}px) rotate(480deg) scale(${sc})` },
            ],
            { duration: 1100, easing: 'cubic-bezier(.65,0,.35,1)' },
          )
        } finally {
          f.remove()
        }
        alive()
      }
      vlabel.current.style.backgroundImage = `url(${track.cover})`
      v.classList.add('on')
      if (!calm) v.animate([{ transform: 'scale(1.04)' }, { transform: 'scale(.98)' }, { transform: 'none' }], { duration: 350, easing: 'ease-out' })
      // 4. sleeve goes back into the crate
      if (!calm) {
        d.getAnimations().forEach((x) => x.cancel())
        d.style.visibility = ''
        anim(s, [{ transform: 'translateX(240px) rotate(0deg)' }, { transform: `rotate(${rz}deg)` }], { duration: 600, easing: 'cubic-bezier(.16,1,.3,1)' }).then(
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
      } else {
        a.removeAttribute('src')
        setState('paused')
      }
      await wait(300)
      alive()
      if (track.src) play(true)
    } catch {
      /* unmounted mid-sequence */
    } finally {
      d0(all)
    }
  }
  const d0 = (all: HTMLElement[]) => all.forEach((x) => x.classList.remove('busy'))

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
