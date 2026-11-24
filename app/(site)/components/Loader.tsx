'use client'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { anim, reducedMotion } from '../lib/motion'
import MascotSlot from './MascotSlot'
import { getLoad, onLoad } from '../mascot/progress'
import { setPose } from '../mascot/director'
import { pickVariant } from '../mascot/variant'
import '../styles/sections/loader.css'

type Props = {
  onDone: () => void
  /** Hero title; when null (hero not built yet) the word fades out instead of travelling. */
  heroTitle: RefObject<HTMLElement | null>
  heroPanel: RefObject<HTMLElement | null>
}

/** The four loader layouts. Slot placement is in px from the viewport; `fore` = forehead centre + boop button size, as fractions of the slot. */
type Layout = { shot: 'bust' | 'full' | 'face'; w: number; h: number; left: number; top: number; fore: [number, number, number, number]; dx: number; dy: number }
function layoutFor(v: number, vw: number, vh: number): Layout {
  if (v === 1) return { shot: 'bust', w: 680, h: 610, left: vw - 640, top: (vh - 610) / 2 - 30, fore: [0.5, 0.3, 0.42, 0.53], dx: -0.16 * vw, dy: 0 } // beside: leans in toward the y
  if (v === 2) return { shot: 'full', w: 400, h: 580, left: vw / 2 - 200, top: vh / 2 - 30 - 290, fore: [0.5, 0.2, 0.3, 0.2], dx: 0, dy: 0 } // sits on the letters (placed from the word rect below)
  if (v === 3) { const h = vh * 1.2; return { shot: 'face', w: h * 1.1, h, left: (vw - h * 1.1) / 2, top: (vh - h) / 2 - vh * 0.12, fore: [0.5, 0.6, 0.4, 0.4], dx: 0, dy: 0 } } // face: filling the screen
  return { shot: 'bust', w: 800, h: 710, left: vw / 2 - 400, top: vh - 470, fore: [0.5, 0.3, 0.42, 0.53], dx: 0, dy: -0.09 * vh } // peek-bottom: head and reaching hand over the bottom edge
}

/** Letters drop, counter runs to 100, she waits to be booped, then the sheet shrinks into the hero panel and the word travels into the title. */
export default function Loader({ onDone, heroTitle, heroPanel }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const word = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const count = useRef<HTMLSpanElement>(null)
  const bar = useRef<HTMLElement>(null)
  const done = useRef(onDone)
  done.current = onDone
  const [intro, setIntro] = useState(false)
  const [boop, setBoop] = useState(false)
  const [booped, setBooped] = useState(false)
  const introOn = useRef(false)
  const boopFn = useRef<() => void>(() => {})
  const btn = useRef<HTMLButtonElement>(null)
  const [lay, setLay] = useState(-1) // loader layout, picked when she turns up
  const layRef = useRef(-1)

  useEffect(() => {
    const L = root.current!, w = word.current!, bg = sheet.current!
    const timers: ReturnType<typeof setTimeout>[] = []
    let iv: ReturnType<typeof setInterval> | undefined
    let live = true
    let morphed = false
    let booped = false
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
      const o = introOn.current ? layoutFor(layRef.current, innerWidth, innerHeight) : { dx: 0, dy: 0 } // the word makes room for her
      w.style.transform = `translate(${(innerWidth - r.width) / 2 + o.dx}px,${(innerHeight - r.height) / 2 - 30 + o.dy}px)`
    }

    if (reducedMotion()) {
      w.classList.add('rm')
      center()
      show(100)
      later(() => { void anim(bg, [{ opacity: 1 }, { opacity: 0 }], { duration: 250 }); anim(L, [{ opacity: 1 }, { opacity: 0 }], { duration: 250 }).then(finish, finish) }, 150)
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
    const end = () => {
      if (ending) return
      ending = true
      clearInterval(iv)
      show(100)
      later(() => { setPose('idle'); morph() }, 350)
    }
    // 100 and she is ready: wait for the boop (no timeout), then she tips back out of frame
    const offerBoop = () => {
      ending = true
      clearInterval(iv)
      show(100)
      setBoop(true)
      boopFn.current = () => {
        if (!live || booped) return
        booped = true
        if (btn.current) btn.current.style.display = 'none'
        setBooped(true)
        setPose('boopBack')
        const g = document.getElementById('lgm')
        const fin = () => { if (!live) return; setPose('idle'); morph() }
        if (!g) return fin()
        g.animate(
          [{ transform: 'none', opacity: 1 }, { transform: 'scale(.96)', opacity: 1, offset: 0.1 }, { transform: 'translateY(60vh) scaleY(.8)', opacity: 0 }],
          { duration: 780, easing: 'ease-in', fill: 'forwards' },
        ).finished.then(fin, fin)
      }
    }
    iv = setInterval(() => {
      const l = getLoad()
      const real = l.state !== 'off' && !l.reduced
      if (real) {
        n = Math.min(100, Math.max(n, n + Math.ceil((l.pct - n) * 0.06)))
        show(n)
        if (l.state === 'ready' && Date.now() - t0 >= 1200 && n >= 100) introOn.current ? offerBoop() : end()
        else if (l.state !== 'ready' && Date.now() - t0 >= 9500) end()
      } else {
        n = Math.min(100, n + Math.ceil(Math.random() * 6))
        show(n)
        if (n >= 100) end()
      }
    }, 45)

    // close-up of her once she is ready
    const arm = () => {
      const l = getLoad()
      if (l.state === 'off' && !introOn.current) setIntro(false)
      if (l.state === 'ready' && !l.reduced && !introOn.current && !ending) {
        introOn.current = true
        layRef.current = pickVariant('loader', 4)
        setLay(layRef.current)
        center()
        setIntro(true)
      }
    }
    arm()
    const off = onLoad(arm)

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
      off()
      timers.forEach(clearTimeout)
    }
  }, [heroPanel, heroTitle])

  useEffect(() => { if (intro) setPose(lay === 2 ? 'sitLogo' : 'stareTry') }, [intro, lay])
  // sit layout: the slot rides on the word, hips on the top of the letters
  useEffect(() => {
    if (!intro || lay !== 2) return
    const wr = document.getElementById('lword')?.getBoundingClientRect()
    const g = document.getElementById('lgm')
    if (!wr || !g) return
    const L = layoutFor(2, innerWidth, innerHeight)
    g.style.left = wr.left + wr.width * 0.56 - L.w / 2 + 'px'
    g.style.top = wr.top + wr.height * 0.2 - L.h * 0.5 + 'px'
  }, [intro, lay])
  useEffect(() => {
    if (!boop) return
    const r = document.getElementById('lgm')?.getBoundingClientRect()
    const b = btn.current
    if (r && b) {
      const [fx, fy, bw, bh] = layoutFor(layRef.current, innerWidth, innerHeight).fore
      b.style.width = r.width * bw + 'px'; b.style.height = r.height * bh + 'px'
      b.style.left = r.left + r.width * fx - r.width * bw / 2 + 'px'; b.style.top = r.top + r.height * fy - r.height * bh / 2 + 'px'
    }
    b?.focus()
  }, [boop])

  const LAY = layoutFor(lay, typeof innerWidth === 'number' ? innerWidth : 1440, typeof innerHeight === 'number' ? innerHeight : 900)
  return (
    <>
    <div id="lsheet" ref={sheet} />
    <div id="loader" className={intro && lay === 3 ? 'loader lface' : 'loader'} ref={root} role="status" aria-label="Loading">
      <div className="word" id="lword" ref={word}>
        {[...'reokiy'].map((c, i) => <span key={i}>{c}</span>)}
      </div>
      <span className="hint" aria-live="polite">{booped ? 'bonk ♡' : boop ? 'boop her forehead ♡' : 'loading her world…'}</span>
      {intro && <MascotSlot id="lgm" intro shot={LAY.shot} w={LAY.w} h={LAY.h} label="" style={{ left: LAY.left, top: LAY.top }} />}
      {boop && <button type="button" className="boop" ref={btn} aria-label="Boop her forehead" onClick={() => boopFn.current()} />}
      <span className="count" id="lcount" ref={count}>00</span>
      <div className="bar"><i id="lbar" ref={bar} /></div>
    </div>
    </>
  )
}
