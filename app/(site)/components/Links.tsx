'use client'
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { FALLBACK_ACTIVITIES, FANSLY_LIVE_URL, ICONS, LINKS, MASCOT_IDLE, MASCOT_LEAVE, MASCOT_LIVE, MASCOT_SIT, MASCOT_THANKS, SOCIALS } from '../content/links'
import { trackLiveClick } from '../../components/FanslyLiveBanner'
import type { useDiscord } from '../../hooks/useDiscord'
import { anim, reducedMotion } from '../lib/motion'
import { useMockupMode } from '../lib/useMockupMode'
import type { HeroLive } from './Hero'
import MascotSlot from './MascotSlot'
import { useRedeem } from './RedeemPopup'
import { useArrival } from '../lib/useArrival'
import { rememberedLine } from '../mascot/trip'
import '../styles/sections/links.css'

const RING: Record<string, string> = { online: '#3ba55d', idle: '#faa61a', dnd: '#ed4245' }
const STATUS_WORD: Record<string, string> = { online: 'online', idle: 'idle', dnd: 'do not disturb', offline: 'offline' }
const EXT = { target: '_blank', rel: 'noopener noreferrer' } as const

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

export default function Links({ live, discord }: { live: HeroLive & { url?: string }; discord: ReturnType<typeof useDiscord> }) {
  const root = useRef<HTMLElement>(null)
  const head = useRef<HTMLHeadingElement>(null)
  const slotEl = useRef<HTMLElement>(null)
  useArrival('links', slotEl, { line: () => rememberedLine('links') })
  const redeem = useRedeem()
  const mockup = useMockupMode()
  const { data, error, avatarUrl } = discord

  const [split, setSplit] = useState(false)
  const [demoLive, setDemoLive] = useState<boolean | null>(null)
  const isLive = demoLive ?? live.isLive
  const liveUrl = live.url || FANSLY_LIVE_URL
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [mTop, setMTop] = useState('40vh')
  const [cap, setCap] = useState(MASCOT_IDLE)
  const [pfp, setPfp] = useState('/images/logo-1024.webp')
  const [pa, setPa] = useState(0)

  const status = data?.discord_status
  const items = data ? lines(data.activities, data.spotify) : FALLBACK_ACTIVITIES
  // Presence needs live Lanyard data; hidden while it is unreachable.
  const showPresence = !error && !!data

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

  // Rotating presence line.
  const n = items.length
  useEffect(() => {
    setPa(0)
    if (n < 2) return
    const t = setInterval(() => setPa((p) => (p + 1) % n), 2600)
    return () => clearInterval(t)
  }, [n])

  const hrefOf = (key: string, href: string) => (key === 'Fansly' && isLive ? liveUrl : href)

  const hover = (e: { currentTarget: HTMLElement }, say: string) => {
    const sec = root.current
    if (sec) {
      const ar = e.currentTarget.getBoundingClientRect()
      const sr = sec.getBoundingClientRect()
      setMTop(`${ar.top - sr.top + ar.height / 2 - 150}px`)
    }
    setCap(say)
  }

  // Counts clicks that actually lead to the live stream (the real stream state, not the mockup demo toggle).
  const countLive = (key: string) => { if (key === 'Fansly' && live.isLive) trackLiveClick(null) }

  const click = (e: MouseEvent<HTMLAnchorElement>, confirm?: string) => {
    if (confirm) {
      e.preventDefault()
      setConfirmOpen((o) => !o)
      return
    }
    if (!reducedMotion()) {
      anim(e.currentTarget, [{ transform: 'translateX(10px)' }, { transform: 'translateX(10px) scale(.96)' }, { transform: 'translateX(10px)' }], { duration: 250 })
    }
    setCap(MASCOT_LEAVE)
  }

  const toggleDemo = () => {
    const next = !isLive
    setDemoLive(next)
    setCap(next ? MASCOT_LIVE : MASCOT_SIT)
  }

  return (
    <section id="links" ref={root} className={isLive ? 'islive' : undefined}>
      <span className="bigword">links</span>
      <h2 className={split ? 'split in' : 'split'} ref={head} aria-label="links">
        {[...'links'].map((ch, i) => (
          <span className="ch" key={i} aria-hidden="true">
            <i style={{ transitionDelay: `${i * 45}ms` }}>{ch}</i>
          </span>
        ))}
      </h2>
      <div className="prof glass" style={{ '--lpfp': `url(${pfp})`, '--lst': (status && RING[status]) || (status ? '#747f8d' : '#3ba55d') } as CSSProperties}>
        <div className="top">
          <div className="pfp"><i /></div>
          <div>
            <h3>reokiy</h3>
            <span className="handle">@reoki14 · VRChat creator</span>
          </div>
        </div>
        <p className="bio">hey i&apos;m reokiy, your lewd dumb elf ♡<br />check out my links :3</p>
        <a className="live" href={liveUrl} onClick={() => { if (live.isLive) trackLiveClick(null) }} {...EXT}><span className="dot" />LIVE on Fansly right now · watch →</a>
        {showPresence && (
          <div className="presence">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS.Discord} /></svg>
            <span><span style={{ opacity: 0.7 }}>{STATUS_WORD[status ?? 'online']}{items.length ? ' · ' : ''}</span></span>
            {items.length > 0 && (
              <span className="act">
                <span id="pact" style={{ transform: `translateY(${-pa * 1.4}em)` }}>
                  {items.map((t, i) => <b key={i}>{t}</b>)}
                </span>
              </span>
            )}
          </div>
        )}
        <div className="socials" id="socials">
          {SOCIALS.map((s) => (
            <a key={s.key} className="glass" href={hrefOf(s.key, s.href)} title={s.label} aria-label={s.label} style={{ '--ac': s.color } as CSSProperties} onClick={() => countLive(s.key)} {...EXT}>
              <Icon k={s.key} />
            </a>
          ))}
        </div>
        {mockup && (
          <button className="demo" id="livedemo" type="button" onClick={toggleDemo}>
            {isLive ? 'simulate: stream ends' : 'simulate: Fansly goes live'}
          </button>
        )}
      </div>
      <div className="list" id="list">
        {LINKS.map((l) => (
          <div key={l.key} style={{ display: 'contents' }}>
            <a
              className={`lk glass${l.featured ? ' feat' : ''}${l.key === 'Fansly' ? ' fansly' : ''}`}
              href={hrefOf(l.key, l.href)}
              style={{ '--ac': l.color } as CSSProperties}
              aria-expanded={l.confirm ? confirmOpen : undefined}
              onMouseEnter={(e) => hover(e, l.mascot)}
              onFocus={(e) => hover(e, l.mascot)}
              onClick={(e) => { countLive(l.key); click(e, l.confirm) }}
              {...EXT}
            >
              <span className="ic"><Icon k={l.key} /></span>
              <span>
                <b>{l.label}{l.featured && <span className="chip18">18+</span>}</b>
                <small>{l.sub}</small>
              </span>
              <span className="ar" aria-hidden="true">↗</span>
            </a>
            {l.confirm && (
              <div className={confirmOpen ? 'confirm on' : 'confirm'} inert={!confirmOpen}>
                <div>
                  <div className="in glass">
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
        <button className="tk red" type="button" onClick={(e) => redeem.open(e.currentTarget)}>
          <span>redeem<small>got a code?</small></span>
          <span className="n">✦</span>
        </button>
      </div>
      <MascotSlot id="lm" slotRef={slotEl} w={180} h={200} shot="bust" label="mascot" caption={cap} style={{ left: 'calc(36vw - 90px)', top: mTop }} />
    </section>
  )
}
