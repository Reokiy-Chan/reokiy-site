'use client'
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref, type RefObject } from 'react'
import type { useDiscord } from '../../hooks/useDiscord'
import { anim, dust, reducedMotion, wait } from '../lib/motion'
import MascotSlot from './MascotSlot'
import { useMockupMode } from '../lib/useMockupMode'
import { setPose } from '../mascot/director'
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

const jelly = (s: Element) => {
  s.classList.remove('wob')
  void (s as HTMLElement).offsetWidth
  s.classList.add('wob')
}

export default function Hero({ images, live, discord, revealed, titleRef, panelRef, ref }: Props) {
  const home = useRef<HTMLElement>(null)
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
    type St = { el: HTMLDivElement; x: number; y: number; vx: number; vy: number; drag: boolean; sq: number; sx: number; rot: number; ox: number; oy: number; lx: number; ly: number }
    const stks: St[] = stk.current.filter(Boolean).map((el, i) => ({
      el: el!, x: H.clientWidth * STICKERS[i][0], y: H.clientHeight * STICKERS[i][1],
      vx: 0, vy: 0, drag: false, sq: 1, sx: 1, rot: 0, ox: 0, oy: 0, lx: 0, ly: 0,
    }))
    const paint = (s: St) => { s.el.style.transform = `translate(${s.x}px,${s.y}px) rotate(${s.rot}deg) scale(${s.sx * (2 - s.sq)},${s.sq * (2 - s.sx)})` }
    const cleanups: (() => void)[] = []
    stks.forEach((s) => {
      const down = (e: PointerEvent) => { const r = H.getBoundingClientRect(); s.drag = true; s.el.setPointerCapture(e.pointerId); s.ox = e.clientX - r.left - s.x; s.oy = e.clientY - r.top - s.y; s.lx = e.clientX; s.ly = e.clientY; s.sq = 1.15 }
      const move = (e: PointerEvent) => { if (!s.drag) return; const r = H.getBoundingClientRect(); s.vx = e.clientX - s.lx; s.vy = e.clientY - s.ly; s.lx = e.clientX; s.ly = e.clientY; s.x = e.clientX - r.left - s.ox; s.y = e.clientY - r.top - s.oy; if (rm) paint(s) }
      const up = () => { s.drag = false; s.vx *= 1.4; s.vy *= 1.4; if (rm) { s.sq = 1; paint(s) } }
      s.el.addEventListener('pointerdown', down)
      s.el.addEventListener('pointermove', move)
      s.el.addEventListener('pointerup', up)
      cleanups.push(() => { s.el.removeEventListener('pointerdown', down); s.el.removeEventListener('pointermove', move); s.el.removeEventListener('pointerup', up) })
      paint(s)
    })
    // reduced motion: stickers stay where they are (no gravity, no bounce), but can still be dragged
    if (rm) return () => cleanups.forEach((f) => f())

    // trampoline letters: each letter of the title is a spring. A sticker landing on one sinks it and gets flung back
    // up harder; the mascot landing on or kicking them pushes them too (bounce.current). translate/scale props, so
    // the hover wobble (transform) still plays on top.
    type Lt = { el: HTMLElement; l: number; r: number; t: number; y: number; v: number }
    let lts: Lt[] = []
    let measured = 0
    const measure = () => {
      const hr = H.getBoundingClientRect()
      lts = [...(titleRef.current?.querySelectorAll<HTMLElement>('.jl') ?? [])].map((el, i) => {
        const r = el.getBoundingClientRect()
        const o = lts[i]
        const y = o?.y ?? 0
        return { el, l: r.left - hr.left, r: r.right - hr.left, t: r.top - hr.top - y + r.height * 0.18, y, v: o?.v ?? 0 } // top of the glyph, not of its line box
      })
      measured = performance.now()
    }
    bounce.current = (cx: number, v: number) => {
      if (!lts.length) measure()
      lts.forEach((L) => {
        const d = Math.abs((L.l + L.r) / 2 - cx)
        if (d < 340) L.v += v * Math.max(0, 1 - d / 340)
      })
      if (!raf && visible) raf = requestAnimationFrame(loop)
    }
    const springs = () => {
      for (const L of lts) {
        L.v += -0.22 * L.y - 0.13 * L.v // stiff, a little underdamped: two or three visible wobbles
        L.y += L.v
        if (Math.abs(L.y) < 0.05 && Math.abs(L.v) < 0.05) { L.y = L.v = 0 }
        L.el.style.translate = L.y ? `0 ${L.y.toFixed(1)}px` : ''
        L.el.style.scale = L.y ? `${(1 + L.y * 0.006).toFixed(3)} ${(1 - L.y * 0.008).toFixed(3)}` : ''
      }
    }

    let raf = 0, visible = true
    const loop = () => {
      raf = 0
      if (!visible) return
      const W = H.clientWidth, Hh = H.clientHeight
      if (performance.now() - measured > 500) measure() // layout moves (resize, reveal): cheap enough twice a second
      springs()
      stks.forEach((s) => {
        if (!s.drag) {
          const bot0 = s.y + S
          s.vy += 0.48; s.x += s.vx; s.y += s.vy; s.vx *= 0.995; s.vy *= 0.994; s.rot += s.vx * 1.5
          if (s.vy > 0) for (const L of lts) {
            const top = L.t + L.y
            if (bot0 <= top + 6 && s.y + S >= top && s.x + S * 0.72 > L.l && s.x + S * 0.28 < L.r) {
              s.y = top - S
              L.v += Math.min(s.vy, 26) * 0.55 // the letter sinks under her weight
              s.vy = -Math.min(Math.max(s.vy * 1.08, 13), 30) // and flings her back up, a bit harder
              s.sq = 0.55
              break
            }
          }
          if (s.y > Hh - S) { s.y = Hh - S; if (Math.abs(s.vy) > 3) s.sq = 0.55; s.vy *= -0.6; s.vx *= 0.88 }
          if (s.y < 0) { s.y = 0; s.vy *= -0.6 }
          if (s.x < 0) { s.x = 0; if (Math.abs(s.vx) > 3) s.sx = 0.55; s.vx *= -0.7 }
          if (s.x > W - S) { s.x = W - S; if (Math.abs(s.vx) > 3) s.sx = 0.55; s.vx *= -0.7 }
        }
        s.sq += (1 - s.sq) * 0.18; s.sx += (1 - s.sx) * 0.18
        paint(s)
      })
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
    const top = Math.max(pr.top - hr.top - Hh + 6, 76), x = pr.left - hr.left + pr.width * 0.6, ex = pr.right - hr.left - W * 0.55, fy = hr.height - Hh - 34
    const lx = chip ? chip.left - hr.left - W - 6 : Math.min(ex + 150, hr.width * 0.5 - W / 2)
    const st = [...(story.current?.children ?? [])]
    const cap = (i: number, t: string) => {
      if (run !== heroRun.current) throw 0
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
    try {
      cap(0, 'Falls from the sky, stretched like taffy!')
      if (arriving) {
        // She falls in on the stage's own travel from the loader: hold her slot on the glass and wait for her to land.
        await Promise.all([anim(m, [{ transform: at(x, top) }, { transform: at(x, top) }], { duration: 1 }), new Promise<void>((r) => { m.addEventListener('mascot:landed', () => r(), { once: true }); setTimeout(r, 4000) })])
        if (run !== heroRun.current) throw 0
      } else await Promise.all([anim(m, [{ transform: at(x, -500) }, { transform: at(x, top) }], { duration: 700, easing: 'cubic-bezier(.55,0,1,.45)' }), anim(b, [{ transform: 'scale(.75,1.45)' }, { transform: 'scale(.75,1.45)' }], { duration: 700 })])
      cap(1, 'SPLAT onto the glass.'); dust(H, x + W / 2, top + Hh)
      bounce.current(x + W / 2, 16) // the title takes the hit like a trampoline
      await anim(b, [{ transform: 'scale(1.5,.5)' }, { transform: 'scale(.85,1.18)' }, { transform: 'scale(1.06,.95)' }, { transform: 'none' }], { duration: 650, easing: 'ease-out' })
      cap(2, 'Sits on the edge, swinging her legs.')
      await anim(b, [{ transform: 'none' }, { transform: 'scale(1.05,.68)' }], { duration: 320, easing: 'cubic-bezier(.34,1.56,.64,1)' })
      if (pickVariant('hero', 2) === 1) {
        // variant: she rubs the bump on her head, then waves, before the play bit
        setPose('rubHead')
        await wait(1500)
        cap(2, 'Ow. Waves it off.')
        setPose('waveHero')
        await wait(1700)
        setPose('idle')
      } else await wait(1500)
      cap(3, 'Plays: kicks the letters under her.')
      const L = [...(titleRef.current?.querySelectorAll('.jl') ?? [])]
      for (let i = 0; i < 4; i++) {
        await anim(b, [{ transform: 'scale(1.05,.68) rotate(0)' }, { transform: 'scale(1.05,.68) rotate(-14deg)' }, { transform: 'scale(1.05,.68) rotate(10deg)' }, { transform: 'scale(1.05,.68)' }], { duration: 420 })
        jelly(L[2 + (i % 4)])
        const kr = L[2 + (i % 4)]?.getBoundingClientRect()
        if (kr) bounce.current(kr.left + kr.width / 2 - H.getBoundingClientRect().left, 9)
      }
      cap(4, 'Tries to climb down… very carefully…')
      await anim(b, [{ transform: 'scale(1.05,.68)' }, { transform: 'none' }], { duration: 250 })
      bounce.current(x + W / 2, 8) // she pushes off the glass
      await anim(m, [{ transform: at(x, top) }, { transform: at(ex, top) }], { duration: 1200, easing: 'ease-in-out' })
      await anim(b, [{ transform: 'none' }, { transform: 'rotate(16deg)' }, { transform: 'rotate(-8deg)' }, { transform: 'rotate(26deg)' }], { duration: 800 })
      cap(5, '…slips! Cartoon flip, face-plant.')
      await Promise.all([anim(m, [{ transform: at(ex, top) }, { transform: at(ex + 80, top - 90), offset: 0.3 }, { transform: at(lx, fy) }], { duration: 850, easing: 'cubic-bezier(.45,0,.9,.55)' }), anim(b, [{ transform: 'rotate(26deg)' }, { transform: 'rotate(250deg)' }], { duration: 850 })])
      dust(H, lx + W / 2, fy + Hh)
      bounce.current(lx + W / 2, 14) // the floor lands her next to the title: the letters jolt
      await anim(b, [{ transform: 'rotate(270deg) scale(1.25,.75)' }, { transform: 'rotate(270deg)' }], { duration: 280 })
      await wait(1000)
      // she jumps back up: the letters get knocked as she leaves the floor and again when she lands
      bounce.current(lx + W / 2, -10)
      const hop = anim(b, [{ transform: 'rotate(270deg)' }, { transform: 'rotate(0) translateY(-50px) scale(.9,1.15)' }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.34,1.56,.64,1)' })
      wait(420).then(() => run === heroRun.current && bounce.current(lx + W / 2, 12))
      await hop
      cap(6, LAST_CAPTION)
    } catch {
      /* superseded by a newer run */
      setPose('idle')
    }
  }, [panelRef, titleRef])

  useImperativeHandle(ref, () => ({ start }), [start])
  useEffect(() => { if (revealed) void start() }, [revealed, start])
  useEffect(() => () => { heroRun.current++ }, [])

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
          <span><b>VRChat creator.</b><br />Photos, videos, collabs and a family of six.</span>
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
