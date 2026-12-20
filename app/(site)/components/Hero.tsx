'use client'
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref, type RefObject } from 'react'
import type { useDiscord } from '../../hooks/useDiscord'
import { anim, dust, reducedMotion, wait } from '../lib/motion'
import { bindBall, jelly, kickSprings, makeBall, measureSprings, paintBall, stepBall, stepSprings, type Ball, type Spring } from '../lib/physics'
import MascotSlot from './MascotSlot'
import { useMockupMode } from '../lib/useMockupMode'
import { useHeroIris } from '../lib/useHeroIris'
import { gagPose } from '../mascot/flags'
import type { Pose } from '../mascot/director'
import { pickVariant } from '../mascot/variant'
import '../styles/sections/home.css'

export type HeroHandle = { start: () => Promise<void> }
export type HeroLive = { isLive: boolean; title: string; url?: string }

type Props = {
  images: string[]
  live: HeroLive
  discord: ReturnType<typeof useDiscord>
  /** Flips true when the loader hands over: title and meta fade in and the mascot story starts. */
  revealed: boolean
  titleRef: RefObject<HTMLHeadingElement | null>
  panelRef: RefObject<HTMLDivElement | null>
  ref?: Ref<HeroHandle>
}

/** [x, y] as fractions of the hero, then the icon (paw is drawn separately). */
const STICKERS: [number, number, string][] = [
  [0.1, 0.18, 'M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11z'],
  [0.86, 0.14, ''],
  [0.05, 0.6, 'M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 21l1.6-7L2 9.2l7.1-.6z'],
]
const STORY = ['falls', 'lands', 'sits', 'plays', 'climbs down', 'slips!', '↻']
const STATUS_RING: Record<string, string> = { online: '#3ba55d', idle: '#faa61a', dnd: '#ed4245' }
const LAST_CAPTION = 'Pops up, dusts herself off, pretends nothing happened. (click ↻ to replay)'

export default function Hero({ images, live, discord, revealed, titleRef, panelRef, ref }: Props) {
  const home = useRef<HTMLElement>(null)
  useHeroIris(home)
  const kb = useRef<HTMLDivElement>(null)
  /** Pushes the trampoline letters near x (px in #home) down by v. Set by the sticker physics. */
  const bounce = useRef<(x: number, v: number) => void>(() => {})
  const mockup = useMockupMode()
  const hmBody = useRef<HTMLDivElement>(null)
  const hmCap = useRef<HTMLDivElement>(null)
  const story = useRef<HTMLDivElement>(null)
  const hand = useRef<HTMLDivElement>(null)
  const pfbig = useRef<HTMLSpanElement>(null)
  const patc = useRef<HTMLSpanElement>(null)
  const stk = useRef<(HTMLDivElement | null)[]>([])
  const heroRun = useRef(0)
  const [ki, setKi] = useState(0)
  const [seen, setSeen] = useState<Set<number>>(() => new Set([0, 1]))
  const { data, avatarUrl } = discord
  const status = data?.discord_status

  // Discord avatar + status ring colour, same custom properties the mockup sets on :root
  useEffect(() => {
    const set = (u: string) => document.documentElement.style.setProperty('--pfp', `url(${u})`)
    set('/images/logo-1024.webp')
    if (!avatarUrl) return
    // only swap in the Discord avatar once it actually loads (CDN blocked/offline keeps the logo)
    const img = new Image()
    img.onload = () => set(avatarUrl)
    img.src = avatarUrl
    return () => { img.onload = null }
  }, [avatarUrl])
  useEffect(() => {
    if (status) document.documentElement.style.setProperty('--pst', STATUS_RING[status] ?? '#747f8d')
  }, [status])

  // Ken Burns carousel: only the current and next slide have their image loaded
  useEffect(() => {
    if (images.length < 2) return
    const t = setInterval(() => setKi((k) => (k + 1) % images.length), 5000)
    return () => clearInterval(t)
  }, [images.length])
  useEffect(() => {
    if (images.length < 2) return
    setSeen((s) => {
      const n = new Set(s)
      n.add(ki)
      n.add((ki + 1) % images.length)
      return n.size === s.size ? s : n
    })
  }, [ki, images.length])

  // glass glare + background parallax
  useEffect(() => {
    const H = home.current!, P = panelRef.current!, K = kb.current!
    const move = (e: PointerEvent) => {
      const r = P.getBoundingClientRect()
      P.style.setProperty('--mx', e.clientX - r.left + 'px')
      P.style.setProperty('--my', e.clientY - r.top + 'px')
      if (!reducedMotion()) K.style.transform = `translate(${(e.clientX / innerWidth - 0.5) * -30}px,${(e.clientY / innerHeight - 0.5) * -20}px)`
    }
    H.addEventListener('pointermove', move)
    return () => H.removeEventListener('pointermove', move)
  }, [panelRef])

  // throwable stickers
  useEffect(() => {
    const H = home.current!
    const rm = reducedMotion()
    const S = 78
    const stks: Ball[] = stk.current.filter(Boolean).map((el, i) => makeBall(el!, H.clientWidth * STICKERS[i][0], H.clientHeight * STICKERS[i][1]))
    const cleanups = stks.map((s) => { paintBall(s); return bindBall(s, H, rm) })
    // reduced motion: stickers stay where they are (no gravity, no bounce), but can still be dragged
    if (rm) return () => cleanups.forEach((f) => f())

    // trampoline letters: each letter of the title is a spring. A sticker landing on one sinks it and gets flung back
    // up harder; the mascot landing on or kicking them pushes them too (bounce.current). translate/scale props, so
    // the hover wobble (transform) still plays on top.
    let lts: Spring[] = []
    let measured = 0
    const measure = () => {
      lts = measureSprings(H, [...(titleRef.current?.querySelectorAll<HTMLElement>('.jl') ?? [])], lts)
      measured = performance.now()
    }
    bounce.current = (cx: number, v: number) => {
      if (!lts.length) measure()
      kickSprings(lts, cx, v)
      if (!raf && visible) raf = requestAnimationFrame(loop)
    }

    let raf = 0, visible = true
    const loop = () => {
      raf = 0
      if (!visible) return
      const W = H.clientWidth, Hh = H.clientHeight
      if (performance.now() - measured > 500) measure() // layout moves (resize, reveal): cheap enough twice a second
      stepSprings(lts)
      stks.forEach((s) => stepBall(s, lts, W, Hh, S))
      raf = requestAnimationFrame(loop)
    }
    const io = new IntersectionObserver((es) => {
      visible = es[0].isIntersecting
      if (visible && !raf) raf = requestAnimationFrame(loop)
    })
    io.observe(H)
    raf = requestAnimationFrame(loop)
    return () => { io.disconnect(); if (raf) cancelAnimationFrame(raf); cleanups.forEach((f) => f()); bounce.current = () => {} }
  }, [titleRef])

  // mascot choreography: falls from the sky, lands, sits, plays, climbs down, slips
  const start = useCallback(async () => {
    const H = home.current!, P = panelRef.current!, b = hmBody.current
    const m = b?.parentElement
    if (!m || !b) return
    const run = ++heroRun.current
    const arriving = document.getElementById('mascot3d')?.dataset.arrive !== undefined // she is still on the intro's stage travel
    m.getAnimations().forEach((a) => a.cancel())
    b.getAnimations().forEach((a) => a.cancel())
    const pr = P.getBoundingClientRect(), hr = H.getBoundingClientRect(), W = b.offsetWidth, Hh = b.offsetHeight
    // her slot is 240x470: she stands on the glass below the nav, then slips to the floor left of the live chip
    const chip = H.querySelector('.chip')?.getBoundingClientRect()
    const top = Math.max(pr.top - hr.top - Hh + 6, 76 + 30), x = pr.left - hr.left + pr.width * 0.5 - W / 2, // centred on the panel: she lands right on top of it
       ex = pr.right - hr.left - W * 0.55, fy = hr.height - Hh - 34
    const lx = chip ? chip.left - hr.left - W - 6 : Math.min(ex + 150, hr.width * 0.5 - W / 2)
    const st = [...(story.current?.children ?? [])]
    let landed = false
    // her gag poses only while she is really in this slot: once she has travelled on (fast scroll) the script stops instead of posing her in the next section
    const here = () => run === heroRun.current && m.classList.contains('has-3d')
    const hp = (id: string, p: Pose) => { if (here()) gagPose(id, p) }
    const cap = (i: number, t: string) => {
      if (run !== heroRun.current || (landed && !m.classList.contains('has-3d'))) throw 0
      st.forEach((s, k) => s.classList.toggle('on', k === i))
      if (hmCap.current) hmCap.current.textContent = t
    }
    const at = (X: number, Y: number) => `translate(${X}px,${Y}px)`
    if (innerWidth < 768) return
    if (reducedMotion()) {
      m.style.transform = at(lx, fy)
      cap(6, LAST_CAPTION)
      return
    }
    document.body.dataset.heroRun = '' // the idle knock (RhythmBreakers) waits until her hero script is over
    try {
      cap(0, 'Falls from the sky, stretched like taffy!')
      if (arriving) {
        // She falls in on the stage's own travel from the loader: hold her slot on the glass and wait for her to land.
        await Promise.all([anim(m, [{ transform: at(x, top) }, { transform: at(x, top) }], { duration: 1 }), new Promise<void>((r) => { m.addEventListener('mascot:landed', () => r(), { once: true }); setTimeout(r, 4000) })])
        if (run !== heroRun.current) throw 0
      } else await Promise.all([anim(m, [{ transform: at(x, -500) }, { transform: at(x, top) }], { duration: 700, easing: 'cubic-bezier(.55,0,1,.45)' }), anim(b, [{ transform: 'scale(.75,1.45)' }, { transform: 'scale(.75,1.45)' }], { duration: 700 })])
      landed = true
      cap(1, 'SPLAT onto the glass.'); dust(H, x + W / 2, top + Hh)
      hp('gag:herofall', 'dropSquash') // the landing plays her fall clip
      bounce.current(x + W / 2, 16) // the title takes the hit like a trampoline
      await anim(b, [{ transform: 'scale(1.5,.5)' }, { transform: 'scale(.85,1.18)' }, { transform: 'scale(1.06,.95)' }, { transform: 'none' }], { duration: 650, easing: 'ease-out' })
      cap(2, 'Settles on the title, leaning on it.')
      hp('gag:herofall', 'sitLogo')
      await anim(b, [{ transform: 'none' }, { transform: 'scale(1.03,.93)' }], { duration: 320, easing: 'cubic-bezier(.34,1.56,.64,1)' })
      if (pickVariant('hero', 2) === 1) {
        // variant: she rubs the bump on her head, then waves, before the play bit
        hp('gag:herofall', 'rubHead')
        await wait(1500)
        cap(2, 'Ow. Waves it off.')
        hp('gag:herofall', 'waveHero')
        await wait(1700)
        hp('gag:herofall', 'idle')
      } else await wait(1500)
      cap(3, 'Plays: kicks the letters under her.')
      hp('gag:herofall', 'footFlick')
      const L = [...(titleRef.current?.querySelectorAll('.jl') ?? [])]
      for (let i = 0; i < 4; i++) {
        await anim(b, [{ transform: 'scale(1.03,.93) rotate(0)' }, { transform: 'scale(1.03,.93) rotate(-14deg)' }, { transform: 'scale(1.03,.93) rotate(10deg)' }, { transform: 'scale(1.03,.93)' }], { duration: 420 })
        jelly(L[2 + (i % 4)])
        const kr = L[2 + (i % 4)]?.getBoundingClientRect()
        if (kr) bounce.current(kr.left + kr.width / 2 - H.getBoundingClientRect().left, 9)
      }
      cap(4, 'Gets up and strolls along the glass edge.')
      await anim(b, [{ transform: 'scale(1.03,.93)' }, { transform: 'none' }], { duration: 250 })
      hp('gag:herofall', 'idle')
      await wait(450)
      bounce.current(x + W / 2, 8) // she pushes off the glass
      hp('gag:herofall', 'walkOff') // she really walks (a looping walk clip) at a walking pace, no sliding
      await anim(m, [{ transform: at(x, top) }, { transform: at(ex, top) }], { duration: Math.max(1600, Math.abs(ex - x) / 0.12), easing: 'linear' })
      hp('gag:herofall', 'idle')
      cap(5, 'Peeks over the edge… and hops down.')
      await wait(700)
      const hx = Math.max(0, lx) // lands left of the live chip, never on top of it
      hp('gag:herohop', 'idle') // the hop clip (jump to front)
      bounce.current(ex + W / 2, -8)
      await Promise.all([
        anim(m, [{ transform: at(ex, top) }, { transform: at((ex + hx) / 2, top - 60), offset: 0.4 }, { transform: at(hx, fy) }], { duration: 760 + Math.min(500, Math.abs(ex - hx) * 0.8), easing: 'cubic-bezier(.3,0,.7,1)' }),
        anim(b, [{ transform: 'scale(1.04,.9)' }, { transform: 'scale(.94,1.1)', offset: 0.35 }, { transform: 'none' }], { duration: 760 }),
      ])
      dust(H, hx + W / 2, fy + Hh)
      bounce.current(hx + W / 2, 14) // the floor lands her: the letters jolt
      await anim(b, [{ transform: 'scale(1.14,.84)' }, { transform: 'none' }], { duration: 300, easing: 'ease-out' })
      cap(6, LAST_CAPTION)
      hp('gag:herofall', 'idle')
    } catch {
      /* superseded by a newer run, or she left the slot */
      if (m.classList.contains('has-3d')) gagPose('gag:herofall', 'idle')
    } finally {
      if (run === heroRun.current) delete document.body.dataset.heroRun
    }
  }, [panelRef, titleRef])

  useImperativeHandle(ref, () => ({ start }), [start])
  useEffect(() => { if (revealed) void start() }, [revealed, start])
  useEffect(() => () => { heroRun.current++; delete document.body.dataset.heroRun }, [])

  // headpats on the pfp: hand cursor, rub side to side (or click) to pat
  useEffect(() => {
    const pb = pfbig.current!, pc = patc.current!, hd = hand.current!, H = home.current!
    let n = 0, lastX = 0, dir = 0, acc = 0
    let hideT: ReturnType<typeof setTimeout> | undefined
    const pat = (x: number, y: number) => {
      n++
      pc.textContent = n >= 10 ? `♡ ${n} headpats · she’s melting` : `♡ ${n} headpat${n > 1 ? 's' : ''}`
      pc.classList.add('on')
      clearTimeout(hideT)
      hideT = setTimeout(() => pc.classList.remove('on'), 2500)
      hd.classList.add('pat')
      setTimeout(() => hd.classList.remove('pat'), 120)
      pb.classList.remove('squish'); void pb.offsetWidth; pb.classList.add('squish')
      if (reducedMotion()) return // no floating hearts
      const h = document.createElement('span')
      h.className = 'heart'; h.textContent = '♥'; h.style.left = x + 'px'; h.style.top = y - 30 + 'px'
      H.appendChild(h)
      h.animate(
        [{ transform: 'translate(-50%,0) scale(.5)', opacity: 1 }, { transform: `translate(${(Math.random() - 0.5) * 70 - 10}px,-80px) scale(1.2)`, opacity: 0 }],
        { duration: 900, easing: 'ease-out' },
      ).finished.then(() => h.remove(), () => h.remove())
    }
    const enter = (e: PointerEvent) => { hd.classList.add('on'); lastX = e.clientX }
    const leave = () => hd.classList.remove('on')
    const move = (e: PointerEvent) => {
      hd.style.left = e.clientX + 'px'; hd.style.top = e.clientY + 'px'
      const dx = e.clientX - lastX
      lastX = e.clientX
      if (Math.abs(dx) < 1) return
      const d = Math.sign(dx)
      if (d === dir) acc += Math.abs(dx)
      else { if (acc > 18) pat(e.clientX, e.clientY); dir = d; acc = Math.abs(dx) }
    }
    const click = (e: MouseEvent) => pat(e.clientX, e.clientY)
    pb.addEventListener('pointerenter', enter)
    pb.addEventListener('pointerleave', leave)
    pb.addEventListener('pointermove', move)
    pb.addEventListener('click', click)
    return () => {
      clearTimeout(hideT)
      pb.removeEventListener('pointerenter', enter)
      pb.removeEventListener('pointerleave', leave)
      pb.removeEventListener('pointermove', move)
      pb.removeEventListener('click', click)
    }
  }, [])

  return (
    <section id="home" ref={home}>
      <div className="kb" id="kb" ref={kb}>
        {images.map((src, i) => (
          <i
            key={src}
            className={i === ki ? 'on' : undefined}
            style={{ backgroundImage: seen.has(i) ? `url(${src})` : undefined, animationDelay: `-${i * 3}s` }}
          />
        ))}
      </div>
      <div className="tint" />
      <div className="hero-panel glass" id="panel" ref={panelRef}>
        <h1 id="htitle" ref={titleRef} className={revealed ? 'show' : undefined}>
          <span className="pfbig" ref={pfbig} title="that’s me">
            <b />
            <span className="patc" ref={patc} />
          </span>
          {[...'reokiy'].map((c, i) => (
            <span key={i} className="jl" onMouseEnter={(e) => jelly(e.currentTarget)}>{c}</span>
          ))}
        </h1>
        <div className={revealed ? 'hero-meta show' : 'hero-meta'} id="hmeta">
          <span><b>VRChat Content Creator.</b><br />Your favourite elf :3</span>
          <span className="chip glass"><i className="dot" />{live.isLive ? 'live now' : 'offline · next stream soon'}</span>
        </div>
      </div>
      {STICKERS.map(([, , d], i) => (
        <div key={i} className="stk" ref={(el) => { stk.current[i] = el }}>
          <svg viewBox="0 0 24 24">
            {i === 1 ? (
              <>
                <ellipse cx="12" cy="16" rx="5" ry="4" /><circle cx="6" cy="10" r="2.2" /><circle cx="10" cy="6.5" r="2.2" /><circle cx="14" cy="6.5" r="2.2" /><circle cx="18" cy="10" r="2.2" />
              </>
            ) : <path d={d} />}
          </svg>
        </div>
      ))}
      <MascotSlot id="hm" w={240} h={470} bodyRef={hmBody} captionRef={hmCap} />
      {mockup && (
        <div className="story glass" id="story" title="replay" ref={story} onClick={() => void start()}>
          {STORY.map((s) => <span key={s}>{s}</span>)}
        </div>
      )}
      <div className="hand" ref={hand}>
        <svg viewBox="0 0 64 64"><path d="M14 40c-3-6-6-12-3-14s6 3 9 8V14c0-3 5-3 5 0v14-17c0-3 5-3 5 0v17-15c0-3 5-3 5 0v15-11c0-3 5-3 5 0v22c0 10-6 17-15 17-6 0-10-3-11-7z" /></svg>
      </div>
    </section>
  )
}
