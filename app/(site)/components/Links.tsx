'use client'
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { FALLBACK_ACTIVITIES, FANSLY_LIVE_URL, ICONS, LINKS, MASCOT_IDLE, MASCOT_LEAVE, MASCOT_LIVE, MASCOT_SIT, MASCOT_THANKS, ROW_LINES, type LinkItem } from '../content/links'
import { trackLiveClick } from '../../components/FanslyLiveBanner'
import type { useDiscord } from '../../hooks/useDiscord'
import { anim, reducedMotion, wait } from '../lib/motion'
import { useMockupMode } from '../lib/useMockupMode'
import type { HeroLive } from './Hero'
import MascotSlot from './MascotSlot'
import { useRedeem } from './RedeemPopup'
import { useArrival } from '../lib/useArrival'
import { hush, say } from '../mascot/bubble'
import { getPose, setPose, type Pose } from '../mascot/director'
import { gagPose } from '../mascot/flags'
import { isHolder, mascotOn, onMascotOn } from '../mascot/presence'
import { markTrip, rememberedLine } from '../mascot/trip'
import { pickVariant } from '../mascot/variant'
import '../styles/sections/links.css'

const RING: Record<string, string> = { online: '#3ba55d', idle: '#faa61a', dnd: '#ed4245' }
const STATUS_WORD: Record<string, string> = { online: 'online', idle: 'idle', dnd: 'do not disturb', offline: 'offline' }
const EXT = { target: '_blank', rel: 'noopener noreferrer' } as const
const FEAT = LINKS.find((l) => l.featured) ?? LINKS[0]
const REST = LINKS.filter((l) => l !== FEAT)
/** Poses she holds while pointing at a row; anything else is left alone when the cursor leaves. */
const POINTING: Pose[] = ['reachRow', 'cheekyCover', 'blush', 'holdCup']
const LIVE_LINE = "she's live! that one ♡"

const Icon = ({ k }: { k: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={ICONS[k]} />
  </svg>
)

/** Lanyard activities as presence lines ("playing X", "listening to Y"). */
function lines(acts: { name: string; type: number; details?: string; state?: string }[] | undefined, spotify?: { song: string }): string[] {
  const out: string[] = []
  for (const a of acts ?? []) {
    if (a.type === 4) continue
    if (a.name === 'Spotify' || a.type === 2) out.push(`listening to ${spotify?.song ?? a.details ?? a.name}`)
    else if (a.type === 0) out.push(`playing ${a.name}`)
    else if (a.type === 1) out.push(`streaming ${a.name}`)
    else if (a.type === 3) out.push(`watching ${a.name}`)
    else out.push(a.name)
  }
  return out
}

export default function Links({ live, discord, images = [] }: { live: HeroLive & { url?: string }; discord: ReturnType<typeof useDiscord>; images?: string[] }) {
  const root = useRef<HTMLElement>(null)
  const head = useRef<HTMLHeadingElement>(null)
  const slotEl = useRef<HTMLElement>(null)
  const cord = useRef<SVGSVGElement>(null)
  const { here, cancel } = useArrival('links', slotEl, { line: () => rememberedLine('links') })
  const [v, setV] = useState<number | null>(null)
  const [on, setOn] = useState(false)
  const [reach, setReach] = useState<string | null>(null)
  const opened = useRef(false)
  const openedAt = useRef(0)
  const left = useRef(false)
  const acting = useRef(0)
  const reachRef = useRef<string | null>(null)
  reachRef.current = reach
  const redeem = useRedeem()
  const mockup = useMockupMode()
  const { data, error, avatarUrl } = discord
  // Variant layout only applies while she is on; with her off the section is exactly the base layout.
  const vv = on ? (v ?? 0) : 0

  const [split, setSplit] = useState(false)
  const [demoLive, setDemoLive] = useState<boolean | null>(null)
  const isLive = demoLive ?? live.isLive
  const liveUrl = live.url || FANSLY_LIVE_URL
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [mTop, setMTop] = useState('40vh')
  const [cap, setCap] = useState(MASCOT_IDLE)
  const [pfp, setPfp] = useState('/images/logo-1024.webp')
  const [pa, setPa] = useState(0)
  // Visible at all: the presence ticker only runs while the section is near the viewport.
  const [near, setNear] = useState(false)
  // Background rotation: starts only once the section is near the viewport; reduced motion keeps one still image.
  const [bgOn, setBgOn] = useState(false)
  const [bi, setBi] = useState(0)
  const [bseen, setBseen] = useState<Set<number>>(() => new Set())

  const status = data?.discord_status
  const items = data ? lines(data.activities, data.spotify) : FALLBACK_ACTIVITIES
  // Presence needs live Lanyard data; hidden while it is unreachable.
  const showPresence = !error && !!data
  const ring = (status && RING[status]) || '#747f8d'

  useEffect(() => {
    setV(pickVariant('links', 3))
    setOn(mascotOn())
    return onMascotOn(setOn)
  }, [])

  useEffect(() => {
    const el = root.current
    if (!el) return
    const io = new IntersectionObserver((es) => es.forEach((x) => {
      setNear(x.isIntersecting)
      if (x.isIntersecting) setBgOn(true)
    }), { rootMargin: '600px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  useEffect(() => {
    if (!bgOn || !images.length) return
    setBseen((s) => {
      const n = new Set(s)
      n.add(bi)
      if (!reducedMotion()) n.add((bi + 1) % images.length)
      return n.size === s.size ? s : n
    })
  }, [bgOn, bi, images.length])
  useEffect(() => {
    if (!bgOn || !near || images.length < 2 || reducedMotion()) return
    const t = setInterval(() => setBi((k) => (k + 1) % images.length), 5000)
    return () => clearInterval(t)
  }, [bgOn, near, images.length])

  const acts = () => here && !!cancel && mascotOn() && !reducedMotion() && matchMedia('(min-width:768px)').matches
  const actsRef = useRef(acts)
  actsRef.current = acts
  const isLiveRef = useRef(isLive)
  isLiveRef.current = isLive

  /** Moves her slot (variant 0) level with the row she is pointing at. */
  const aim = (el: Element) => {
    const sec = root.current
    if (!sec || vv) return
    const ar = el.getBoundingClientRect()
    const sr = sec.getBoundingClientRect()
    setMTop(`${Math.max(0, Math.min(ar.top - sr.top + ar.height / 2 - 150, sr.height - 440 - 16))}px`) // full body: keep her feet inside the section (a bust faded at the waist read as cut off)
  }

  // A new stay starts with nothing opened; leaving mid-act drops the pose and the bubble.
  useEffect(() => {
    opened.current = false
    if (!cancel) return
    // Once she settles: the row under the cursor wins (no mouseenter fires for it); otherwise, when the stream is on, she points at it.
    const sig = cancel
    const t = window.setTimeout(() => {
      if (sig.aborted || !actsRef.current() || getPose() !== 'idle') return
      const row = root.current?.querySelector('.lk:hover')
      const key = LINKS.find((l) => row?.getAttribute('data-k') === l.key)?.key
      if (key) return reachFor(key)
      const feat = root.current?.querySelector('.hot')
      if (!isLiveRef.current || !feat) return
      const my = ++acting.current
      aim(feat)
      setReach(FEAT.key)
      gagPose('links:hover', 'reachRow')
      say(LIVE_LINE)
      wait(2600).then(() => {
        if (acting.current !== my || sig.aborted) return
        setReach((r) => (r === FEAT.key ? null : r))
        if (getPose() === 'reachRow') setPose('idle')
      })
    }, 1800)
    const stop = () => {
      acting.current++
      setReach(null)
      cord.current?.removeAttribute('data-on')
      if (!isHolder('links')) return
      setPose('idle')
      hush()
    }
    cancel.addEventListener('abort', stop)
    return () => {
      clearTimeout(t)
      cancel.removeEventListener('abort', stop)
    }
    // reachFor/aim read refs and stable setters only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cancel])

  // The visitor comes back from a link she delivered them to.
  useEffect(() => {
    if (!cancel) return
    const back = () => {
      if (!opened.current || cancel.aborted || !actsRef.current() || Date.now() - openedAt.current < 600) return
      opened.current = false
      left.current = false
      const my = ++acting.current
      gagPose('links:back', 'backAlready')
      say('back already?')
      wait(2200).then(() => acting.current === my && !cancel.aborted && getPose() === 'backAlready' && setPose('idle'))
    }
    // focus alone also fires on alt-tab round trips; it only counts after the page lost focus following the click
    const vis = () => (document.visibilityState === 'visible' ? back() : opened.current && (left.current = true))
    const blur = () => { if (opened.current) left.current = true }
    const focus = () => left.current && back()
    document.addEventListener('visibilitychange', vis)
    window.addEventListener('blur', blur)
    window.addEventListener('focus', focus)
    return () => {
      document.removeEventListener('visibilitychange', vis)
      window.removeEventListener('blur', blur)
      window.removeEventListener('focus', focus)
    }
  }, [cancel])

  useEffect(() => {
    const el = head.current
    if (!el) return
    const io = new IntersectionObserver((es) => es.forEach((x) => x.isIntersecting && setSplit(true)), { threshold: 0.3 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // Discord avatar, swapped in only once it loads; the logo stays when the CDN is blocked.
  useEffect(() => {
    if (!avatarUrl) return
    const img = new Image()
    img.onload = () => setPfp(avatarUrl)
    img.src = avatarUrl
    return () => {
      img.onload = null
    }
  }, [avatarUrl])

  // Rotating presence line (only while the section is near the screen).
  const n = items.length
  useEffect(() => {
    if (n < 2 || !near) return
    const t = setInterval(() => setPa((p) => (p + 1) % n), 2600)
    return () => clearInterval(t)
  }, [n, near])
  const pi = n ? pa % n : 0

  const hrefOf = (key: string, href: string) => (key === 'Fansly' && isLive ? liveUrl : href)

  /** Hovering a row: she reaches for it and comments. */
  const reachFor = (key: string) => {
    if (!actsRef.current()) return
    const r = ROW_LINES[key]
    acting.current++
    setReach(key)
    gagPose('links:hover', r?.pose ?? 'reachRow')
    if (r) say(key === 'Fansly' && isLiveRef.current ? LIVE_LINE : r.line)
  }
  const unreach = () => {
    setReach(null)
    if (POINTING.includes(getPose())) setPose('idle')
  }

  /** The cord: from her hand to the row's jack, drawn while she pulls it, plugged in as the row lights up. */
  const plug = (el: HTMLElement, my: number) => {
    const svg = cord.current
    const sec = root.current
    const slot = slotEl.current
    if (!svg || !sec || !slot) return
    const sr = sec.getBoundingClientRect()
    const mr = slot.getBoundingClientRect()
    const jr = (el.querySelector('.jack') ?? el).getBoundingClientRect()
    const tx = jr.left + jr.width / 2 - sr.left
    const ty = jr.top + jr.height / 2 - sr.top
    const toRight = tx > mr.left + mr.width / 2 - sr.left
    const hx = mr.left - sr.left + mr.width * (toRight ? 0.66 : 0.34)
    const hy = mr.top - sr.top + mr.height * 0.6
    const sag = 90 + Math.abs(tx - hx) * 0.18
    const d = `M${hx},${hy} C${hx + (tx - hx) * 0.25},${Math.max(hy, ty) + sag} ${tx - (tx - hx) * 0.25},${Math.max(hy, ty) + sag} ${tx},${ty}`
    const path = svg.querySelector('path')
    const tip = svg.querySelector('circle')
    if (!path || !tip) return
    path.setAttribute('d', d)
    tip.setAttribute('cx', String(tx))
    tip.setAttribute('cy', String(ty))
    svg.style.setProperty('--ac', el.style.getPropertyValue('--ac') || 'var(--pink)')
    svg.setAttribute('data-on', '')
    path.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 650, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'both' })
    tip.animate([{ opacity: 0, transform: 'scale(0)' }, { opacity: 1, transform: 'scale(1.5)', offset: 0.6 }, { opacity: 1, transform: 'scale(1)' }], { duration: 380, delay: 620, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'both' })
    wait(650).then(() => {
      if (acting.current !== my) return
      el.setAttribute('data-glow', '')
      wait(600).then(() => el.removeAttribute('data-glow'))
    })
    wait(1500).then(() => acting.current === my && svg.removeAttribute('data-on'))
  }

  /** The throw: she delivers the visitor to the row they picked. Runs after window.open / the anchor, never before. */
  const deliver = (key: string, el: HTMLElement | null) => {
    markTrip({ linksOpened: [key.toLowerCase()] })
    opened.current = true
    left.current = false
    openedAt.current = Date.now()
    const sig = cancel
    if (!sig || !actsRef.current()) return
    const my = ++acting.current
    // Into the live stream she sends you off on a paper plane; everything else gets plugged in.
    const pose: Pose = key === 'Fansly' && isLiveRef.current ? 'paperPlane' : 'plugCord'
    gagPose('links:click', pose)
    if (pose === 'plugCord' && el) plug(el, my)
    wait(pose === 'paperPlane' ? 2500 : 1500).then(() => acting.current === my && !sig.aborted && getPose() === pose && setPose('idle'))
  }

  const hover = (e: { currentTarget: HTMLElement }, text: string) => {
    aim(e.currentTarget)
    setCap(text)
  }

  // Counts clicks that actually lead to the live stream (the real stream state, not the mockup demo toggle).
  const countLive = (key: string) => { if (key === 'Fansly' && live.isLive) trackLiveClick(null) }

  const click = (e: MouseEvent<HTMLAnchorElement>, key: string, confirm?: string) => {
    if (confirm) {
      e.preventDefault()
      setConfirmOpen((o) => !o)
      return
    }
    if (!reducedMotion()) {
      anim(e.currentTarget, [{ scale: '1' }, { scale: '.96' }, { scale: '1' }], { duration: 250 })
    }
    setCap(MASCOT_LEAVE)
    deliver(key, e.currentTarget)
  }

  const toggleDemo = () => {
    const next = !isLive
    setDemoLive(next)
    setCap(next ? MASCOT_LIVE : MASCOT_SIT)
  }

  /** Shared row wiring: hover/focus point her at it, leaving drops the point, click counts and delivers. */
  const rowProps = (l: LinkItem) => ({
    href: hrefOf(l.key, l.href),
    'data-k': l.key,
    'data-reach': reach === l.key ? '' : undefined,
    style: { '--ac': l.color } as CSSProperties,
    onMouseEnter: (e: { currentTarget: HTMLElement }) => { hover(e, l.mascot); reachFor(l.key) },
    onFocus: (e: { currentTarget: HTMLElement }) => { hover(e, l.mascot); reachFor(l.key) },
    onMouseLeave: unreach,
    onBlur: unreach,
    onClick: (e: MouseEvent<HTMLAnchorElement>) => { countLive(l.key); click(e, l.key, l.confirm) },
    ...EXT,
  })

  return (
    <section id="links" ref={root} className={isLive ? 'islive' : undefined} data-v={v ?? undefined} data-on={on ? '' : undefined} data-near={near ? '' : undefined}>
      {images.length > 0 && (
        <div className="lbg" aria-hidden="true">
          {images.map((src, i) => (
            <i key={src} className={i === bi ? 'on' : undefined} style={{ backgroundImage: bseen.has(i) ? `url(${src})` : undefined, animationDelay: `-${i * 3}s` }} />
          ))}
        </div>
      )}
      <h2 className={split ? 'split in' : 'split'} ref={head} aria-label="links">
        {[...'links'].map((ch, i) => (
          <span className="ch" key={i} aria-hidden="true">
            <i style={{ transitionDelay: `${i * 45}ms` }}>{ch}</i>
          </span>
        ))}
      </h2>
      <div className="prof glass" style={{ '--lpfp': `url(${pfp})`, '--lst': showPresence ? ring : '#747f8d' } as CSSProperties}>
        <div className="top">
          <div className="pfp"><i /></div>
          <div>
            <h3>reokiy</h3>
            <span className="handle">@reoki14 · VRChat creator</span>
          </div>
        </div>
        <p className="bio">hey i&apos;m reokiy, your lewd dumb elf ♡<br />check out my links :3</p>
        <div className="now" aria-live="polite">
          <div className="st">
            <i className="dot" aria-hidden="true" />
            <span className="k">stream</span>
            {isLive ? (
              <a className="v live" href={liveUrl} onClick={() => countLive('Fansly')} {...EXT}>live on fansly · watch →</a>
            ) : (
              <span className="v">offline · back soon ♡</span>
            )}
          </div>
          {showPresence && (
            <div className="dc" style={{ '--dot': ring } as CSSProperties}>
              <i className="dot" aria-hidden="true" />
              <span className="k">discord</span>
              <span className="v">
                <span className="w">{STATUS_WORD[status ?? 'offline']}</span>
                {n > 0 && (
                  <span className="act">
                    <span style={{ transform: `translateY(${-pi * 1.4}em)` }}>
                      {items.map((t, i) => <b key={i} aria-hidden={i !== pi}>{t}</b>)}
                    </span>
                  </span>
                )}
              </span>
            </div>
          )}
        </div>
        {mockup && (
          <button className="demo" id="livedemo" type="button" onClick={toggleDemo}>
            {isLive ? 'simulate: stream ends' : 'simulate: Fansly goes live'}
          </button>
        )}
      </div>
      <div className="col">
        <a className="lk hot" {...rowProps(FEAT)}>
          <span className="jack" aria-hidden="true" />
          <span className="tx">
            <span className="kk">{isLive ? <><i className="ping" aria-hidden="true" />live now</> : <>main stage · <span className="chip18">18+</span></>}</span>
            <b>{FEAT.label}</b>
            <small>{isLive ? "i'm on right now, come watch ♡" : FEAT.sub}</small>
          </span>
          <span className="big" aria-hidden="true"><Icon k={FEAT.key} /></span>
          <span className="ar" aria-hidden="true">↗</span>
        </a>
        <div className="list glass" id="list">
          {REST.map((l) => (
            <div key={l.key} style={{ display: 'contents' }}>
              <a className="lk" aria-expanded={l.confirm ? confirmOpen : undefined} {...rowProps(l)}>
                <span className="jack" aria-hidden="true" />
                <span className="ic"><Icon k={l.key} /></span>
                <span className="tx">
                  <b>{l.label}{l.confirm && <span className="chip18">18+</span>}</b>
                  <small>{l.sub}</small>
                </span>
                <span className="ar" aria-hidden="true">↗</span>
              </a>
              {l.confirm && (
                <div className={confirmOpen ? 'confirm on' : 'confirm'} inert={!confirmOpen}>
                  <div>
                    <div className="in">
                      <span>{l.confirm}</span>
                      <span>
                        <button className="no" type="button" onClick={() => setConfirmOpen(false)}>cancel</button>
                        <button
                          className="go"
                          type="button"
                          onClick={() => {
                            setConfirmOpen(false)
                            setCap(MASCOT_THANKS)
                            window.open(l.href, '_blank', 'noopener,noreferrer')
                            deliver(l.key, root.current?.querySelector(`.list .lk[data-k="${l.key}"]`) as HTMLElement | null)
                          }}
                        >
                          continue →
                        </button>
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="tickets">
          <button id="redeem-code" className="tk red" type="button" onClick={(e) => redeem.open(e.currentTarget)}>
            <span>redeem<small>got a code?</small></span>
            <span className="n">✦</span>
          </button>
        </div>
      </div>
      <svg className="cord" ref={cord} aria-hidden="true">
        <path pathLength={1} />
        <circle r="7" />
      </svg>
      <MascotSlot id="lm" slotRef={slotEl} w={vv === 0 ? 220 : 240} h={vv === 0 ? 440 : 470} shot="full" label="mascot" caption={cap} style={vv ? undefined : { left: 'calc(41.6vw - 190px)', top: mTop }} />
    </section>
  )
}
