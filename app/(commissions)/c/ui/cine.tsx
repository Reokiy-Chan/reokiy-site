'use client'
// Cinematic studio sections: few things on screen, each with a lot of atmosphere.
// The page is a conversation with her: the hero asks, the faq answers, everything in between shows.
import { useEffect, useRef, useState } from 'react'
import MascotSlot from '../../../(site)/components/MascotSlot'
import { usePin, useSeen, Split, setPose, say, STEPS, type Pose } from './kit'
import { glideTo } from '../../../(site)/lib/motion'
import ProfileMenu from '../../../(site)/components/ProfileMenu'
import './cine.css'

const PICS = [1, 2, 3, 4, 5, 6, 7].map((n) => `/images/journey/bg${n}.jpg`)
const HERO_PICS = ['VRChat_2026-07-05_18-53-35.553_3840x2160.webp', 'VRChat_2026-08-16_02-41-01.227_3840x2160.webp', 'VRChat_2026-08-22_19-07-36.882_3840x2160.webp', 'VRChat_2026-08-28_02-22-02.600_3840x2160.webp', 'VRChat_2026-09-01_20-29-02.868_3840x2160.webp'].map((f) => `/images/bg/${f}`)
const ALL = [...PICS, ...HERO_PICS]
const ROW = (row: number) => ALL.map((_, k) => ALL[(k * 3 + row * 2) % ALL.length])
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))

/* ------------------------------------------------------------------ */
/* TOP BAR: the same pill as the main site, current section lit        */
/* ------------------------------------------------------------------ */
const NAV: [string, string][] = [['top', 'home'], ['models', 'models'], ['how', 'process'], ['order', 'products'], ['order-page', 'ordering'], ['reviews', 'reviews'], ['faq', 'ask']]
export function TopBar({ flip, light, onOrder, news = 0, number }: { flip: (e: React.MouseEvent) => void; light: boolean; onOrder?: (r: DOMRect) => void; news?: number; number?: number }) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const nav = ref.current!
    const links = [...nav.querySelectorAll<HTMLAnchorElement>('a[data-id]')]
    let raf = 0
    const upd = () => {
      raf = 0
      const c = scrollY + innerHeight / 2
      links.forEach((a) => {
        const s = document.getElementById(a.dataset.id!)
        if (!s) return
        const top = s.getBoundingClientRect().top + scrollY
        a.classList.toggle('on', c >= top && c < top + s.offsetHeight)
      })
      const cur = links.find((a) => a.classList.contains('on'))
      if (cur && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: cur.offsetLeft - (nav.clientWidth - cur.offsetWidth) / 2 })
    }
    const req = () => { if (!raf) raf = requestAnimationFrame(upd) }
    upd()
    addEventListener('scroll', req, { passive: true }); addEventListener('resize', req)
    return () => { removeEventListener('scroll', req); removeEventListener('resize', req); cancelAnimationFrame(raf) }
  }, [])
  return (
    <nav ref={ref} className="cknav glass">
      <span className="logo">reokiy</span>
      {NAV.map(([id, label]) => (
        <a key={id} data-id={id} href={`#${id}`} onClick={(e) => { e.preventDefault(); const t = document.getElementById(id); if (t) glideTo(t) }}>{label}</a>
      ))}
      {onOrder && number !== undefined && <button className="myorder" onClick={(e) => onOrder(e.currentTarget.getBoundingClientRect())}>#{String(number).padStart(4, '0')}{news > 0 && <em>{news}</em>}</button>}
      <button className="themebtn" onClick={flip} aria-label="switch theme">
        {light
          ? <svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg>
          : <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>}
      </button>
      <ProfileMenu />
    </nav>
  )
}

/* ------------------------------------------------------------------ */
/* PROMPT: the same box opens the page (hero) and closes it (faq)      */
/* ------------------------------------------------------------------ */
const IDEAS = ['a sunset photo set in my world…', 'fix the toggles on my avatar…', 'a 30 s video of us dancing…', 'a moody shoot in the rain…']
export function Prompt({ onSend, ideas = IDEAS, label }: { onSend: (s: string) => void; ideas?: string[]; label: string }) {
  const [v, setV] = useState('')
  const [ph, setPh] = useState('')
  useEffect(() => {
    let i = 0, c = 0, dir = 1, t = 0
    const tick = () => {
      const s = ideas[i % ideas.length]
      c += dir
      setPh(s.slice(0, c))
      let d = dir > 0 ? 45 : 16
      if (c >= s.length) { dir = -1; d = 1900 } else if (c <= 0) { dir = 1; i++; d = 380 }
      t = window.setTimeout(tick, d)
    }
    t = window.setTimeout(tick, 700)
    return () => clearTimeout(t)
  }, [ideas])
  const send = () => { const s = v.trim(); if (s) { onSend(s); setV('') } }
  return (
    <form className="cprompt" onSubmit={(e) => { e.preventDefault(); send() }}>
      <input value={v} onChange={(e) => setV(e.target.value)} placeholder={ph} aria-label={label} />
      <button aria-label="send" disabled={!v.trim()}>
        <svg viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
      </button>
    </form>
  )
}

/* ------------------------------------------------------------------ */
/* HERO: her, backlit by an eclipse; the words flank her               */
/* ------------------------------------------------------------------ */
export function Hero({ types }: { types: { key: string; name: string; pricing: string; baseCents: number }[] }) {
  const ref = useRef<HTMLElement>(null)
  const [seenRef] = useSeen<HTMLDivElement>(() => setPose('leanIn'))
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let tx = 0, ty = 0, x = 0, y = 0, raf = 0, a = 200
    const move = (e: PointerEvent) => { tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1 }
    const loop = () => {
      x += (tx - x) * 0.06; y += (ty - y) * 0.06
      // the bright edge of the ring turns toward the cursor
      const want = Math.atan2(y, x) * 180 / Math.PI + 90 - 140
      a += (((want - a + 540) % 360) - 180) * 0.04
      el.style.setProperty('--mx', x.toFixed(3)); el.style.setProperty('--my', y.toFixed(3)); el.style.setProperty('--a', `${a.toFixed(1)}deg`)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    addEventListener('pointermove', move, { passive: true })
    const b = setTimeout(() => say('psst… want an avatar like mine? ♡'), 1800)
    return () => { cancelAnimationFrame(raf); removeEventListener('pointermove', move); clearTimeout(b) }
  }, [])
  const onSend = (s: string) => {
    setPose('blush')
    say(s.length > 40 ? 'ooh, you’ve thought about this ♡' : 'i love that ♡ pick a type')
    document.getElementById('order')?.scrollIntoView({ behavior: 'smooth' })
  }
  const letters = (t: string, from: number) => [...t].map((ch, k) => <i key={k} style={{ animationDelay: `${(from + k) * 32}ms` }}>{ch === ' ' ? ' ' : ch}</i>)
  return (
    <section id="top" ref={ref} className="chero">
      <div className="far" aria-hidden="true">
        {[0, 1, 2, 3].map((r) => (
          <div key={r} className={`crow ${r % 2 ? 'rev' : ''}`}>{[...ROW(r), ...ROW(r)].map((u, k) => <span key={k} style={{ backgroundImage: `url(${u})` }} />)}</div>
        ))}
      </div>
      <div className="eclipse" aria-hidden="true"><i className="flare" /><i className="rim" /></div>
      <div ref={seenRef} className="words">
        <span className="pre">commissions · open</span>
        <h1 aria-label="do you want an avatar like mine?">
          <span className="w1" aria-hidden="true"><small>do you want</small>{letters('an avatar', 0)}</span>
          <span className="w2" aria-hidden="true">{letters('like mine?', 9)}</span>
        </h1>
      </div>
      <MascotSlot id="cs-hero" w={400} h={600} shot="bust" className="chm" />
      <div className="ask">
        <Prompt onSend={onSend} label="tell me your idea" />
        <div className="chips">{types.map((t) => <a key={t.key} href="#order">{t.name}<small>{t.pricing === 'quote' ? 'from ' : ''}€{t.baseCents / 100}</small></a>)}</div>
      </div>
      <span className="cue" aria-hidden="true">scroll</span>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* MODEL SLOT: where a collab's animated 3D model will stand.          */
/* Same capsule as the mascot's mockup slot; `form` 0..1 scans it in.  */
/* ------------------------------------------------------------------ */
export function ModelSlot({ name, form = 1, className }: { name: string; form?: number; className?: string }) {
  return (
    <div className={`mslot ${form >= 1 ? 'done' : ''} ${className ?? ''}`} style={{ '--f': form } as React.CSSProperties} aria-label={`${name}, animated 3d model`}>
      <span className="cap" />
      <span className="scan" />
      <span className="lbl"><b>{name}</b>3d model · animated</span>
      <i className="turn" />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* MODELS: each one a full scene; it assembles as you reach it         */
/* ------------------------------------------------------------------ */
export type Avatar = { id: string; name: string; for: string; kind: string; tone: string; pics: number[]; scene: string; pose: Pose; line: string }
function ModelScene({ a, k, chosen, onChoose }: { a: Avatar; k: number; chosen: boolean; onChoose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [c, setC] = useState(0)
  const [near, setNear] = useState(false)
  useEffect(() => {
    let raf = 0
    const tick = () => {
      raf = 0
      const r = ref.current?.getBoundingClientRect()
      if (r) setC(clamp(1 - Math.abs(r.top + r.height / 2 - innerHeight / 2) / (innerHeight * 0.7)))
    }
    const on = () => { if (!raf) raf = requestAnimationFrame(tick) }
    tick()
    addEventListener('scroll', on, { passive: true })
    return () => { removeEventListener('scroll', on); cancelAnimationFrame(raf) }
  }, [])
  return (
    <div ref={ref} className={`mscene ${k % 2 ? 'alt' : ''} ${chosen ? 'chosen' : ''}`} style={{ '--c': a.tone, '--o': c } as React.CSSProperties}
      onPointerEnter={() => setNear(true)} onPointerLeave={() => setNear(false)}>
      <span className="ghost" aria-hidden="true">{String(k + 1).padStart(2, '0')}</span>
      <div className="mstage">
        <ModelSlot name={a.name} form={clamp(c * 1.3 + (near ? 0.3 : 0))} className="mfig" />
        <i className="floor" aria-hidden="true" />
        
      </div>
      <div className="mtext">
        <span className="kick">{String(k + 1).padStart(2, '0')} / 02 · {a.kind}</span>
        <h3>{a.name}</h3>
        <dl><dt>made for</dt><dd>{a.for}</dd><dt>type</dt><dd>{a.kind}</dd><dt>their scene</dt><dd>{a.scene}</dd><dt>took</dt><dd>[N] days</dd></dl>
        <p>[A FEW WORDS ABOUT THIS COLLAB]</p>
        <div className="mpics">{a.pics.map((n) => <i key={n} style={{ backgroundImage: `url(${PICS[n]})` }} />)}</div>
        <button className="mpick" onClick={onChoose} aria-pressed={chosen}>
          {chosen ? <>they’ll be there at the end <b>♡</b></> : <>bring them along <b>→</b></>}
        </button>
      </div>
    </div>
  )
}
export function Models({ avatars, chosen, onChoose }: { avatars: Avatar[]; chosen: number; onChoose: (k: number) => void }) {
  return (
    <section id="models" className="cmods">
      <header><span className="kick">made here · 02 avatars</span><Split className="sh2" text="they started as an idea" /><p>two avatars i made for clients. pick one and it comes with you: you&apos;ll see it born at the end of the process.</p></header>
      {avatars.map((a, k) => <ModelScene key={a.id} a={a} k={k} chosen={chosen === k} onChoose={() => onChoose(k)} />)}
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* HOW IT WORKS: one long shot from midnight to dawn                   */
/* ------------------------------------------------------------------ */
const CH: { w: string; pose: Pose; line: string; time: string; status: string }[] = [
  { w: 'ask', pose: 'leanIn', line: 'tell me everything ♡', time: 'day 1 · 02:14', status: 'new' },
  { w: 'wait', pose: 'dozeCounter', line: 'you’re #3. i’ll ping you', time: 'day 3 · 11:40', status: 'in line' },
  { w: 'pay', pose: 'countCash', line: 'half now, half later', time: 'day 4 · 18:05', status: 'deposit paid' },
  { w: 'make', pose: 'magnifier', line: 'in the zone…', time: 'day 6 · 23:58', status: 'in work' },
  { w: 'approve', pose: 'readTag', line: 'what do you think?', time: 'day 9 · 16:20', status: 'preview' },
  { w: 'yours', pose: 'openCapsule', line: 'it’s all yours ♡', time: 'day 10 · 06:31', status: 'delivered' },
]
// sky from midnight to dawn: [top, horizon]
const SKY = [['#060009', '#16041a'], ['#0a0212', '#24082a'], ['#14041c', '#3d0c2c'], ['#22082c', '#5c1a40'], ['#3d1446', '#b04a6e'], ['#c96a8c', '#fcd2c0']]
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const mix = (a: string, b: string, t: number) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})` }
const rnd = (k: number) => { const v = Math.sin(k * 12.9898) * 43758.5453; return v - Math.floor(v) }
const r2 = (v: number) => Math.round(v * 100) / 100 // rounded so the server and the browser print the same numbers
const STARS = Array.from({ length: 90 }, (_, k) => ({ x: r2(rnd(k) * 100), y: r2(rnd(k + 300) * 70), s: 1 + Math.floor(rnd(k + 600) * 3), d: r2(rnd(k + 900) * 3) }))

export function Flow({ avatar, onJoin }: { avatar: Avatar; onJoin: () => void }) {
  const [ref, p] = usePin<HTMLElement>()
  const n = CH.length
  const x = p * n
  const i = Math.min(n - 1, Math.floor(x))
  const lp = clamp(x - i)
  const active = p > 0 && p < 1
  useEffect(() => { if (active) { setPose(CH[i].pose); say(CH[i].line) } }, [i, active])
  const joined = i === n - 1 && lp > 0.45
  useEffect(() => { if (joined) onJoin() }, [joined, onJoin])

  // sky between this chapter and the next
  const nx = Math.min(n - 1, i + 1)
  const sky = { top: mix(SKY[i][0], SKY[nx][0], lp), hor: mix(SKY[i][1], SKY[nx][1], lp) }
  const dawn = clamp((p - 0.72) / 0.22)
  const ink = mix('#fde8ef', '#2b0613', dawn)
  const d = lp - 0.5
  const wx = -Math.sign(d) * Math.pow(Math.abs(d) * 2, 2.4) * 80
  const wo = 1 - Math.pow(Math.abs(d) * 2, 5)
  return (
    <section ref={ref} id="how" className="cflow">
      <div className="stage" style={{ '--top': sky.top, '--hor': sky.hor, '--ink': ink, '--p': p } as React.CSSProperties}>
        <div className="stars" style={{ opacity: clamp(1 - p * 1.5) }}>{STARS.map((s, k) => <i key={k} style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s, animationDelay: `${s.d}s` }} />)}</div>
        <i className="moon" style={{ top: `${12 + p * 95}%`, opacity: clamp(1 - p * 1.4) }} />
        <i className="sun" style={{ top: `${105 - clamp((p - 0.5) * 2) * 78}%`, opacity: clamp((p - 0.45) * 3) }} />
        <svg className="hill h1" viewBox="0 0 1440 300" preserveAspectRatio="none" style={{ transform: `translateX(${-p * 6}%)` }}><path d="M0 220C200 140 380 200 560 170s420-90 620-30 260 40 260 40v120H0z" /></svg>
        <svg className="hill h2" viewBox="0 0 1440 300" preserveAspectRatio="none" style={{ transform: `translateX(${-p * 12}%)` }}><path d="M0 250c180-40 300-10 470-40s330-60 520-10 300 50 450 20v120H0z" /></svg>

        <div className="word" style={{ transform: `translateX(${wx}vw)`, opacity: wo }} aria-hidden="true">
          <span className={Math.abs(d) < 0.22 ? 'fill' : ''}>{CH[i].w}</span>
        </div>
        <div className="cap" style={{ opacity: clamp(1 - Math.abs(d) * 3.2) }}>
          <span className="kick">{String(i + 1).padStart(2, '0')} · {STEPS[i].t}</span>
          <p>{STEPS[i].d}</p>
        </div>

        <MascotSlot id="cs-flow" w={300} h={520} shot="full" className="flm" />
        <div className={`newbie ${joined ? 'on' : ''}`} style={{ opacity: i === n - 1 ? 1 : 0 }}>
          <ModelSlot name={avatar.name} form={i === n - 1 ? clamp((lp - 0.1) * 2.2) : 0} />
          <span>{avatar.name.toLowerCase()} joined ♡</span>
        </div>

        <aside className="ticket">
          <span className="kick">order #0043 · {avatar.kind}</span>
          <b className="st">{CH[i].status}</b>
          <ol>{CH.map((c, k) => <li key={c.w} className={k < i ? 'done' : k === i ? 'now' : ''}>{STEPS[k].t}</li>)}</ol>
        </aside>

        <div className="rail">
          <span className="time">{CH[i].time}</span>
          <div className="line"><i style={{ transform: `scaleX(${p})` }} />{CH.map((c, k) => <b key={c.w} className={k <= i ? 'on' : ''} style={{ left: `${(k + 0.5) / n * 100}%` }}>{c.w}</b>)}</div>
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* REVIEWS: a constellation of clients orbiting the quote              */
/* ------------------------------------------------------------------ */
const REVIEWS = [
  { who: '[client one]', what: 'photo set', when: '11/18/2026', text: '[REVIEW TEXT FROM A REAL CLIENT, A SENTENCE OR TWO ABOUT HOW IT FELT]', img: 0 },
  { who: '[client two]', what: 'avatar edit', when: '11/12/2026', text: '[REVIEW TEXT FROM A REAL CLIENT]', img: 7 },
  { who: '[client three]', what: 'custom video', when: '11/02/2026', text: '[A LONGER REVIEW FROM A CLIENT WHO HAD A LOT TO SAY ABOUT THE WHOLE THING]', img: 3 },
  { who: '[client four]', what: 'photo set', when: '10/28/2026', text: '[REVIEW TEXT]', img: 9 },
  { who: '[client five]', what: 'avatar edit', when: '10/21/2026', text: '[REVIEW TEXT FROM A REAL CLIENT]', img: 5 },
  { who: '[client six]', what: 'photo set', when: '10/09/2026', text: '[REVIEW TEXT FROM A REAL CLIENT, SHORT AND SWEET]', img: 8 },
  { who: '[client seven]', what: 'custom video', when: '09/30/2026', text: '[REVIEW TEXT FROM A REAL CLIENT]', img: 1 },
  { who: '[client eight]', what: 'photo set', when: '09/14/2026', text: '[REVIEW TEXT]', img: 10 },
  { who: '[client nine]', what: 'avatar edit', when: '09/02/2026', text: '[REVIEW TEXT FROM A REAL CLIENT]', img: 6 },
]
export function Constellation() {
  const [cur, setCur] = useState(0)
  const [hold, setHold] = useState<number | null>(null)
  const orbs = useRef<(HTMLButtonElement | null)[]>([])
  const [ref, seen] = useSeen<HTMLElement>(() => { setPose('readTag'); say('they said nice things ♡') })
  const holdRef = useRef(hold)
  holdRef.current = hold
  const spin = useRef({ ang: 0, vel: 0, drag: false, x: 0 })
  const N = REVIEWS.length
  const go = (k: number) => { setCur((k + N) % N); setPose('blush') }
  useEffect(() => {
    let raf = 0, last = performance.now()
    const loop = (now: number) => {
      const dt = Math.min(50, now - last); last = now
      const s = spin.current
      if (!s.drag) { s.ang += s.vel; s.vel *= 0.94; if (holdRef.current === null) s.ang += dt * 0.00006 }
      orbs.current.forEach((el, k) => {
        if (!el) return
        const a = s.ang + k / N * Math.PI * 2, ring = 1 + (k % 3) * 0.09
        const z = Math.sin(a)
        const x = Math.cos(a) * 42 * ring, y = z * 30 * ring - 4
        el.style.transform = `translate(-50%,-50%) translate(${x}vw, ${y}vh) scale(${0.55 + (z + 1) / 2 * 0.75})`
        el.style.opacity = String(0.3 + (z + 1) / 2 * 0.7)
        el.style.zIndex = String(Math.round(z * 10) + 20)
      })
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [N])
  useEffect(() => {
    if (!seen || hold !== null) return
    const t = setInterval(() => setCur((c) => (c + 1) % N), 7000)
    return () => clearInterval(t)
  }, [seen, hold, cur, N])
  useEffect(() => {
    if (!seen) return
    const key = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') go(cur + 1); if (e.key === 'ArrowLeft') go(cur - 1) }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  })
  // drag anywhere to spin the orbit
  const down = (e: React.PointerEvent) => { if ((e.target as HTMLElement).closest('button,a')) return; spin.current.drag = true; spin.current.x = e.clientX }
  const move = (e: React.PointerEvent) => { const s = spin.current; if (!s.drag) return; const dx = e.clientX - s.x; s.x = e.clientX; s.ang += dx * 0.005; s.vel = dx * 0.005 }
  const up = () => { spin.current.drag = false }
  const r = REVIEWS[cur]
  return (
    <section ref={ref} id="reviews" className="cstars" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up}>
      {REVIEWS.map((x, k) => <i key={k} className={`bgph ${k === cur ? 'on' : ''}`} style={{ backgroundImage: `url(${ALL[x.img % ALL.length]})` }} aria-hidden="true" />)}
      <div className="rhead">
        <span className="kick"># reviews · straight from the server</span>
        <span className="score"><b>♡ ♡ ♡ ♡ ♡</b> from [N] clients</span>
      </div>
      <i className="ring" aria-hidden="true" />
      {REVIEWS.map((x, k) => (
        <button key={k} ref={(n) => { orbs.current[k] = n }} className={`orb ${k === cur ? 'on' : ''}`} aria-label={`review by ${x.who}`}
          onPointerEnter={() => setHold(k)} onPointerLeave={() => setHold(null)} onFocus={() => setHold(k)} onBlur={() => setHold(null)}
          onClick={() => go(k)}>
          <i style={{ backgroundImage: `url(${ALL[(k * 2) % ALL.length]})` }} />
          <span>{x.who}</span>
        </button>
      ))}
      <figure className="quote" key={cur}>
        <span className="src"><i style={{ backgroundImage: `url(${ALL[(cur * 2) % ALL.length]})` }} /><b>{r.who}</b> · {r.when}</span>
        <blockquote>{r.text.split(' ').map((w, k) => <span key={k} style={{ animationDelay: `${k * 45}ms` }}>{w} </span>)}</blockquote>
        <figcaption>{r.what} <em>♡ ♡ ♡ ♡ ♡</em></figcaption>
      </figure>
      <div className="rnav">
        <button onClick={() => go(cur - 1)} aria-label="previous review">←</button>
        <span>{String(cur + 1).padStart(2, '0')} / {String(N).padStart(2, '0')}</span>
        <button onClick={() => go(cur + 1)} aria-label="next review">→</button>
      </div>
      <a className="leave" href="#login">got your code? leave yours →</a>
      <span className="drag" aria-hidden="true">drag to spin</span>
      <MascotSlot id="cs-rev" w={240} h={420} shot="full" className="rvm" />
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* FAQ: ask her anything, she types the answer                         */
/* ------------------------------------------------------------------ */
const QA0: { q: string; a: string; pose: Pose; keys: string[] }[] = [
  { q: 'when do i pay?', a: 'half when your order starts, half before delivery. paypal or ko-fi, and you see each payment on your order.', pose: 'countCash', keys: ['pay', 'price', 'cost', 'money', 'paypal'] },
  { q: 'can i ask for changes?', a: 'yes! two rounds of changes come with every order, right at the preview step.', pose: 'readTag', keys: ['change', 'edit', 'fix', 'revision'] },
  { q: 'what if you’re full?', a: 'join the waitlist. the bot dms you the moment a slot opens.', pose: 'dozeCounter', keys: ['full', 'wait', 'closed', 'slot', 'queue'] },
  { q: 'do i need discord?', a: 'yes. you sign in with it, and that’s where i send updates and your code.', pose: 'plugCord', keys: ['discord', 'sign', 'login', 'account'] },
  { q: 'can you say no?', a: 'i can, and sometimes i will. if i do, nothing is charged.', pose: 'cheekyCover', keys: ['no', 'refuse', 'reject', 'nsfw'] },
]
const HELLO = 'hi ♡ ask me anything about how this works.'
function Typed({ text }: { text: string }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    setN(0)
    const t = setInterval(() => setN((v) => { if (v >= text.length) { clearInterval(t); return v } return v + 1 }), 22)
    return () => clearInterval(t)
  }, [text])
  return <>{text.slice(0, n)}<i className="caret" /></>
}
export function AskMe({ faq }: { faq: { q: string; a: string; keys: string[] }[] }) {
  // the config's questions; the mockup's stay as the fallback while the shop has none
  const QA = faq.length ? faq.map((f) => ({ ...f, pose: 'readTag' as Pose })) : QA0
  const [log, setLog] = useState<{ q: string; a: string }[]>([])
  const ask = (q: string) => {
    const low = q.toLowerCase()
    // the chip's own question, else the entry whose keys (and long question words) show up most in what was typed
    const score = (x: (typeof QA)[number]) => x.keys.filter((k) => k && low.includes(k.toLowerCase())).length + x.q.toLowerCase().split(/W+/).filter((w) => w.length > 4 && low.includes(w)).length
    const hit = QA.find((x) => x.q === q) ?? QA.map((x) => [x, score(x)] as const).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])[0]?.[0]
    setPose(hit?.pose ?? 'cheekyCover')
    say(hit ? 'good question!' : 'ooh, tricky')
    setLog((l) => [...l.slice(-1), { q, a: hit?.a ?? 'that one i’d rather answer myself. sign in and dm me through the bot ♡' }])
  }
  const last = log[log.length - 1]
  const asked = new Set(log.map((x) => x.q))
  return (
    <section id="faq" className="cask">
      <MascotSlot id="cs-faq" w={340} h={480} shot="bust" className="askm" />
      <div className="col">
        <span className="kick">questions</span>
        <Split className="sh2" text="ask me anything" />
        <div className="talk" aria-live="polite">
          {log.length > 1 && <p className="old"><span>{log[0].q}</span>{log[0].a}</p>}
          {last && <span className="you">{last.q}</span>}
          <p className="ans" key={last?.q ?? 'hello'}><Typed text={last?.a ?? HELLO} /></p>
        </div>
        <Prompt onSend={ask} label="ask her a question" ideas={['how long does it take?', 'can i bring my own world?', 'do you do nsfw?']} />
        <div className="chips">{QA.filter((x) => !asked.has(x.q)).map((x) => <button key={x.q} onClick={() => ask(x.q)}>{x.q}</button>)}</div>
      </div>
    </section>
  )
}
