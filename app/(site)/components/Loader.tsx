'use client'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { anim, reducedMotion } from '../lib/motion'
import MascotSlot from './MascotSlot'
import { getLoad, onLoad } from '../mascot/progress'
import { setPose } from '../mascot/director'
import '../styles/sections/loader.css'

type Props = {
  onDone: () => void
  /** Hero title; when null (hero not built yet) the word fades out instead of travelling. */
  heroTitle: RefObject<HTMLElement | null>
  heroPanel: RefObject<HTMLElement | null>
}

/** Letters drop, counter runs to 100, then the sheet shrinks into the hero panel and the word travels into the title. */
export default function Loader({ onDone, heroTitle, heroPanel }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const word = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const count = useRef<HTMLSpanElement>(null)
  const bar = useRef<HTMLElement>(null)
  const done = useRef(onDone)
  done.current = onDone
  const [legs, setLegs] = useState(false)
  const legsOn = useRef(false)

  useEffect(() => {
    const L = root.current!, w = word.current!, bg = sheet.current!
    const timers: ReturnType<typeof setTimeout>[] = []
    let iv: ReturnType<typeof setInterval> | undefined
    let live = true
    let morphed = false
    const later = (f: () => void, ms: number) => timers.push(setTimeout(f, ms))
    const finish = () => {
      if (!live) return
      L.classList.add('done')
      done.current()
    }
    const show = (n: number) => {
      count.current!.textContent = String(n).padStart(2, '0')
      bar.current!.style.width = n + '%'
    }
    const center = () => {
      const r = w.getBoundingClientRect()
      w.style.transform = `translate(${(innerWidth - r.width) / 2}px,${(innerHeight - r.height) / 2 - 30}px)`
    }

    if (reducedMotion()) {
      w.classList.add('rm')
      center()
      show(100)
      later(() => { anim(L, [{ opacity: 1 }, { opacity: 0 }], { duration: 250 }).then(finish, finish) }, 150)
      return () => { live = false; timers.forEach(clearTimeout) }
    }

    center()
    document.fonts?.ready.then(() => {
      if (!live || morphed) return
      // web font swapped in: re-centre without replaying the glide
      w.style.transition = 'none'
      center()
      void w.offsetWidth
      w.style.transition = ''
    })
    ;[...w.children].forEach((s, i) => later(() => s.classList.add('drop'), 200 + i * 90))

    // real progress while 3D runs; today's random counter when there is none
    const t0 = Date.now()
    let n = 0
    let ending = false
    const drop = () => {
      const g = document.getElementById('lgm')
      if (!legsOn.current || !g) { setPose('idle'); return morph() }
      setPose('flail')
      const a = g.animate([{ transform: 'translateY(-35%)' }, { transform: 'translateY(130vh)' }], { duration: 520, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' })
      const fin = () => { if (!live) return; setPose('idle'); morph() }
      a.finished.then(fin, fin)
    }
    const end = () => {
      if (ending) return
      ending = true
      clearInterval(iv)
      show(100)
      later(drop, 350)
    }
    iv = setInterval(() => {
      const l = getLoad()
      const real = l.state !== 'off' && !l.reduced
      if (real) {
        n = Math.min(100, Math.max(n, n + Math.ceil((l.pct - n) * 0.06)))
        show(n)
        if ((l.state === 'ready' && Date.now() - t0 >= 1200 && n >= 100) || Date.now() - t0 >= 9500) end()
      } else {
        n = Math.min(100, n + Math.ceil(Math.random() * 6))
        show(n)
        if (n >= 100) end()
      }
    }, 45)

    // legs in the ceiling once she is ready
    const arm = () => {
      const l = getLoad()
      if (l.state === 'off' && !legsOn.current) setLegs(false)
      if (l.state === 'ready' && !l.reduced && !legsOn.current && !ending) {
        legsOn.current = true
        setLegs(true)
      }
    }
    arm()
    const off = onLoad(arm)
    const jolt = setInterval(() => {
      const g = document.getElementById('lgm')
      if (g && legsOn.current && !ending) g.animate([{ transform: 'translateY(-35%)' }, { transform: 'translateY(-31%)' }, { transform: 'translateY(-35%)' }], { duration: 220 })
    }, 1800)

    function morph() {
      morphed = true
      L.classList.add('morph')
      const p = heroPanel.current?.getBoundingClientRect()
      const h = heroTitle.current?.getBoundingClientRect()
      if (p) bg.style.clipPath = `inset(${p.top}px ${innerWidth - p.right}px ${innerHeight - p.bottom}px ${p.left}px round 48px)`
      if (h) w.style.transform = `translate(${h.left}px,${h.top}px)`
      else anim(w, [{ opacity: 1 }, { opacity: 0 }], { duration: 500 })
      later(() => { bg.style.opacity = '0' }, 700)
      later(finish, 1150)
    }

    return () => {
      live = false
      setPose('idle')
      clearInterval(iv)
      clearInterval(jolt)
      off()
      timers.forEach(clearTimeout)
    }
  }, [heroPanel, heroTitle])

  useEffect(() => { if (legs) setPose('kickLegs') }, [legs])

  return (
    <div id="loader" className="loader" ref={root} role="status" aria-label="Loading">
      <div className="sheetbg" ref={sheet} />
      <div className="word" id="lword" ref={word}>
        {[...'reokiy'].map((c, i) => <span key={i}>{c}</span>)}
      </div>
      <span className="hint">{legs ? "she's stuck. one sec…" : 'loading her world…'}</span>
      {legs && <MascotSlot id="lgm" intro shot="legs" w={390} h={540} label="" />}
      <span className="count" id="lcount" ref={count}>00</span>
      <div className="bar"><i id="lbar" ref={bar} /></div>
    </div>
  )
}
