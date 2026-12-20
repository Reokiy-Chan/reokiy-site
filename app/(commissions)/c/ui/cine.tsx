'use client'
// Cinematic studio sections: few things on screen, each with a lot of atmosphere.
// The page is a conversation with her: the hero asks, the faq answers, everything in between shows.
import { useEffect, useRef, useState } from 'react'
import MascotSlot from '../../../(site)/components/MascotSlot'
import { usePin, useSeen, useLight, Split, setPose, say, STEPS, type Pose } from './kit'
import { glideTo } from '../../../(site)/lib/motion'
import { getPose } from '../../../(site)/mascot/director'
import { FAMILY_OUTFITS } from '../../../(site)/mascot/models'
import { artList } from '../../../(site)/content/art'
import ProfileMenu from '../../../(site)/components/ProfileMenu'
import type { Product } from './cine2'
import './cine.css'

const PICS = artList(7)
const HERO_PICS = artList(5, 7)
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
/** quick order: pick a type, open the order room with it already chosen (the same ck:request the product cards fire) */
function QuickOrder({ products, sel, onSel }: { products: Product[]; sel: number; onSel: (i: number) => void }) {
  const [go, setGo] = useState(0)
  const t = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(t.current), [])
  if (!products.length) return null
  const k = Math.min(sel, products.length - 1)
  const p = products[k]
  const pick = (i: number) => {
    if (i === k) return
    onSel(i)
    setPose(products[i].pose)
    say(products[i].line)
  }
  const start = () => {
    const fire = () => window.dispatchEvent(new CustomEvent('ck:request', { detail: { type: p.key } }))
    setGo((g) => g + 1)
    setPose('staple')
    say('on it ♡')
    clearTimeout(t.current)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) fire()
    else t.current = setTimeout(fire, 520)
  }
  const fmt = (n: number) => `€${Number.isInteger(n) ? n : n.toFixed(2)}`
  return (
    <div className="qdock" style={{ '--n': products.length, '--i': k } as React.CSSProperties}>
      <div className="qseg" role="radiogroup" aria-label="what would you like">
        <i className="qsl" aria-hidden="true" />
        {products.map((q, i) => (
          <button key={q.key} type="button" role="radio" aria-checked={i === k} className={i === k ? 'on' : ''} style={{ animationDelay: `${0.75 + i * 0.07}s` }} onClick={() => pick(i)}>
            <b>{q.name}</b>
            <small key={i === k ? 'on' : 'off'}>{q.from ? 'from ' : ''}{q.was !== undefined && <s>{fmt(q.was)}</s>}{fmt(q.price)}</small>
          </button>
        ))}
      </div>
      <button type="button" className={`qgo ${go ? `g${go % 2}` : ''}`} onClick={start}>
        <span>start my order</span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
      </button>
    </div>
  )
}

/** "an avatar" in the title: the product's name with its article ("an avatar", "a photo set", "a video") */
const phrase = (p?: Product) => {
  const n = (p?.name ?? 'avatar').replace(/^custom\s+/i, '').toLowerCase()
  return `${/^[aeiou]/.test(n) ? 'an' : 'a'} ${n}`
}
/** The word that changes: the old letters roll up and out, the new ones roll in from below, one after another (an odometer of letters). */
function Swap({ text }: { text: string }) {
  const [st, setSt] = useState({ cur: text, prev: '', n: 0 })
  useEffect(() => { setSt((s) => (s.cur === text ? s : { cur: text, prev: s.cur, n: s.n + 1 })) }, [text])
  const L = (t: string, out: boolean) => [...t].map((ch, k) => <i key={k} style={{ animationDelay: `${(out ? k : k + 3) * 28}ms` }}>{ch === ' ' ? '\u00a0' : ch}</i>)
  return (
    <span className="swap" key={st.n}>
      {st.prev && <span className="out" aria-hidden="true">{L(st.prev, true)}</span>}
      <span className={st.prev ? 'in' : 'first'} aria-hidden="true">{st.prev ? L(st.cur, false) : [...st.cur].map((ch, k) => <i key={k} style={{ animationDelay: `${k * 32}ms` }}>{ch === ' ' ? '\u00a0' : ch}</i>)}</span>
    </span>
  )
}
const HERO_MODELS: (string | undefined)[] = [undefined, ...Object.values(FAMILY_OUTFITS).flat().map((o) => o.slug)]

export function Hero({ products }: { products: Product[] }) {
  const ref = useRef<HTMLElement>(null)
  const start = Math.max(0, products.findIndex((p) => p.key === 'edit'))
  const [sel, setSel] = useState(start)
  const auto = useRef(true)
  const [model, setModel] = useState<string | undefined>(undefined) // her outfit this visit: random among all the models we have
  useEffect(() => { setModel(HERO_MODELS[Math.floor(Math.random() * HERO_MODELS.length)]) }, [])
  const n = products.length
  useEffect(() => {
    if (n < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => { if (auto.current && !document.hidden) setSel((i) => (i + 1) % n) }, 3400)
    return () => clearInterval(t)
  }, [n])
  const picked = (i: number) => { auto.current = false; setSel(i) }
  const word = phrase(products[Math.min(sel, Math.max(0, n - 1))])
  const [seenRef] = useSeen<HTMLDivElement>(() => setPose('leanIn'))
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let tx = 0, ty = 0, x = 0, y = 0, raf = 0, a = 200
    let clipOn = false, clipT: ReturnType<typeof setTimeout> | undefined, off = 0, resume = 0
    const move = (e: PointerEvent) => { tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1 }
    const sl0 = document.getElementById('cs-hero')
    // she is drawn INSIDE the slot (not on the fixed layer): the canvas rides the compositor's scroll together with the eclipse, so the two never drift apart by a frame
    sl0?.setAttribute('data-host', '')
    // she stands INSIDE the eclipse: while the shared canvas is drawing her in this slot (it has .has-3d and no flight is running), the canvas is clipped
    // to the disc (cine.css holds the default, so there is no unclipped frame ever). Applied from a mutation callback, i.e. in the same frame the stage
    // adds .has-3d and before it paints, and never dropped for a blip: a tab coming back re-adds .has-3d one frame late, and an opened clip showed her legs.
    const sync = () => {
      const cv = document.getElementById('mascot3d'), sl = document.getElementById('cs-hero')
      if (!cv || !sl) return
      const want = sl.classList.contains('has-3d') && !cv.dataset.trav
      if (want) {
        off = 0
        const sr = sl.getBoundingClientRect(), cr = cv.getBoundingClientRect()
        if (sr.width <= 0 || cr.width <= 0) return
        const R = Math.min(sr.width, sr.height) / 2, at = `${(sr.left + sr.width / 2 - cr.left).toFixed(1)}px ${(sr.top + sr.height / 2 - cr.top).toFixed(1)}px`
        const circle = (r: number) => `circle(${r.toFixed(1)}px at ${at})`
        if (!clipOn) {
          clipOn = true
          clearTimeout(clipT)
          // back from another tab: already in place. Or the drop in from the loader (data-arrive): she falls THROUGH the disc, so the clip is tight from the very first frame
          // (opening at 4R and closing took 0.5 s, long enough to show her legs below and above the eclipse)
          if (performance.now() - resume < 2000 || cv.dataset.arrive !== undefined) { cv.style.transition = 'none'; cv.style.clipPath = circle(R); return }
          cv.style.transition = 'none'
          cv.style.clipPath = circle(R * 4)
          void cv.offsetWidth
          cv.style.transition = 'clip-path .5s cubic-bezier(.22,.61,.36,1)'
          cv.style.clipPath = circle(R)
          clipT = setTimeout(() => { cv.style.transition = '' }, 520)
        } else if (!cv.style.transition || cv.style.transition === 'none') cv.style.clipPath = circle(R) // follows the canvas while it flies
      } else if (clipOn) {
        // a flight leaves at once; a plain .has-3d blip (tab switch, re-pick) must last a few frames before the clip opens
        if (!cv.dataset.trav && (document.hidden || performance.now() - resume < 2000 || ++off < 8)) return
        clipOn = false
        cv.style.transition = 'clip-path .45s cubic-bezier(.4,0,.6,1)'
        cv.style.clipPath = cv.style.clipPath.replace(/circle\(([\d.]+)px/, (_, r) => `circle(${(+r * 4).toFixed(1)}px`)
        clipT = setTimeout(() => { cv.style.clipPath = ''; cv.style.transition = '' }, 480)
      }
    }
    const mo = new MutationObserver(sync)
    const cv0 = document.getElementById('mascot3d')
    if (sl0) mo.observe(sl0, { attributes: true, attributeFilter: ['class'], childList: true })
    if (cv0) mo.observe(cv0, { attributes: true, attributeFilter: ['data-trav'] })
    const vis = () => { if (!document.hidden) { resume = performance.now(); sync() } }
    document.addEventListener('visibilitychange', vis)
    const loop = () => {
      x += (tx - x) * 0.06; y += (ty - y) * 0.06
      // the bright edge of the ring turns toward the cursor
      const want = Math.atan2(y, x) * 180 / Math.PI + 90 - 140
      a += (((want - a + 540) % 360) - 180) * 0.04
      el.style.setProperty('--mx', x.toFixed(3)); el.style.setProperty('--my', y.toFixed(3)); el.style.setProperty('--a', `${a.toFixed(1)}deg`)
      sync()
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    addEventListener('pointermove', move, { passive: true })
    const b = setTimeout(() => say('psst… want an avatar like mine? ♡'), 1800)
    return () => { cancelAnimationFrame(raf); mo.disconnect(); document.removeEventListener('visibilitychange', vis); sl0?.removeAttribute('data-host'); removeEventListener('pointermove', move); clearTimeout(b); clearTimeout(clipT); const cv = document.getElementById('mascot3d'); if (cv) { cv.style.clipPath = ''; cv.style.transition = '' } }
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
        <h1 aria-label={`do you want ${word} like mine?`}>
          <span className="w1" aria-hidden="true"><small>do you want</small><Swap text={word} /></span>
          <span className="w2" aria-hidden="true">{letters('like mine?', 9)}</span>
        </h1>
      </div>
      <MascotSlot id="cs-hero" w={400} h={600} shot="bust" className="chm" model={model} />
      <div className="ask">
        <Prompt onSend={onSend} label="tell me your idea" />
        <QuickOrder products={products} sel={sel} onSel={picked} />
      </div>
      <span className="cue" aria-hidden="true">scroll</span>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* MODEL SLOT: where a collab's animated 3D model will stand.          */
/* Same capsule as the mascot's mockup slot; `form` 0..1 scans it in.  */
/* ------------------------------------------------------------------ */
export function ModelSlot({ name, form = 1, className, model }: { name: string; form?: number; className?: string; model?: string }) {
  return (
    <div className={`mslot ${form >= 1 ? 'done' : ''} ${model ? 'has-img' : ''} ${className ?? ''}`} style={{ '--f': form } as React.CSSProperties} aria-label={`${name}, animated 3d model`}>
      {model ? <img className="mimg" src={`/commissions/${model}.webp`} alt="" draggable={false} /> : <span className="cap" />}
      <span className="scan" />
      {!model && <span className="lbl"><b>{name}</b>3d model · animated</span>}
      <i className="turn" />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* MODELS: each one a full scene; it assembles as you reach it         */
/* ------------------------------------------------------------------ */
export type Avatar = { id: string; model?: string; name: string; for: string; kind: string; tone: string; pics: number[]; photos?: string[]; scene: string; pose: Pose; line: string }
const SITS = new Set<Pose>(['sitWave', 'sitLogo', 'digDome', 'dozeCounter', 'sleepTurntable', 'yawnArrive'])
function ModelScene({ a, k, chosen, onChoose }: { a: Avatar; k: number; chosen: boolean; onChoose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [c, setC] = useState(0)
  const [near, setNear] = useState(false)
  useEffect(() => {
    let raf = 0
    const tick = () => {
      raf = 0
      const r = ref.current?.getBoundingClientRect()
      if (r) {
        const near = clamp(1 - Math.abs(r.top + r.height / 2 - innerHeight / 2) / (innerHeight * 0.7))
        setC(near)
        // the avatars never sit: a sitting pose left over from another section (products, order popup, footer) is swapped for this scene's own pose
        if (near > 0.5 && SITS.has(getPose())) setPose(a.pose)
      }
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
        {a.model ? <MascotSlot id={`cs-m-${a.id}`} w={360} h={640} shot="full" model={a.model} host className="mfig3d" label="" /> : <ModelSlot name={a.name} form={clamp(c * 1.3 + (near ? 0.3 : 0))} className="mfig" />}
        <i className="floor" aria-hidden="true" />
        
      </div>
      <div className="mtext">
        <span className="kick">{String(k + 1).padStart(2, '0')} / 02 · {a.kind}</span>
        <h3>{a.name}</h3>
        <dl><dt>made for</dt><dd>{a.for}</dd><dt>type</dt><dd>{a.kind}</dd><dt>took</dt><dd>[N] days</dd></dl>
        <p>[A FEW WORDS ABOUT THIS COLLAB]</p>
        <div className="mpics">{(a.photos ?? a.pics.map((n) => PICS[n])).map((u) => <i key={u} style={{ backgroundImage: `url(${u})` }} />)}</div>
        <button className="mpick" onClick={onChoose} aria-pressed={chosen}>
          {chosen ? <>they’ll be there at the end <b>♡</b></> : <>bring them along <b>→</b></>}
        </button>
      </div>
    </div>
  )
}
export function Models({ avatars, chosen, onChoose }: { avatars: Avatar[]; chosen: number; onChoose: (k: number) => void }) {
  const [seenRef] = useSeen<HTMLElement>(() => { setPose('waveHero'); say('meet my favourites ♡') })
  return (
    <section id="models" className="cmods" ref={seenRef}>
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
// light theme: the night only dims to a dusky rose (never a black slab on a light page), then the same dawn
const SKY_L = [['#7a3a5e', '#a8587a'], ['#7f3d60', '#b26180'], ['#8a4566', '#c06d88'], ['#9c5274', '#d48593'], ['#c27894', '#efaeac'], ['#f3c6d4', '#fde6d8']]
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const mix = (a: string, b: string, t: number) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})` }
const rnd = (k: number) => { const v = Math.sin(k * 12.9898) * 43758.5453; return v - Math.floor(v) }
const r2 = (v: number) => Math.round(v * 100) / 100 // rounded so the server and the browser print the same numbers
const STARS = Array.from({ length: 90 }, (_, k) => ({ x: r2(rnd(k) * 100), y: r2(rnd(k + 300) * 70), s: 1 + Math.floor(rnd(k + 600) * 3), d: r2(rnd(k + 900) * 3) }))

export function Flow({ avatar, onJoin }: { avatar: Avatar; onJoin: () => void }) {
  const [ref, p] = usePin<HTMLElement>()
  const light = useLight()
  const n = CH.length
  const x = p * n
  const i = Math.min(n - 1, Math.floor(x))
  const lp = clamp(x - i)
  const active = p > 0 && p < 1
  useEffect(() => { if (active) { setPose(CH[i].pose); say(CH[i].line) } }, [i, active])
  const f = i === n - 1 ? clamp((lp - 0.1) * 2.2) : 0 // how far the collab has scanned in
  const joined = i === n - 1 && lp > 0.45
  useEffect(() => { if (joined) onJoin() }, [joined, onJoin])

  // sky between this chapter and the next
  const nx = Math.min(n - 1, i + 1)
  const S = light ? SKY_L : SKY
  const sky = { top: mix(S[i][0], S[nx][0], lp), hor: mix(S[i][1], S[nx][1], lp) }
  const dawn = clamp((p - 0.72) / 0.22)
  const ink = mix(light ? '#fff3f7' : '#fde8ef', '#2b0613', dawn)
  // hand-off to the products: in the last stretch a mist of the page colour rises from the ground, so the stage leaves already in the page's colour
  const mist = clamp((p - 0.9) / 0.1)
  const d = lp - 0.5
  const wx = -Math.sign(d) * Math.pow(Math.abs(d) * 2, 2.4) * 80
  const wo = 1 - Math.pow(Math.abs(d) * 2, 5)
  return (
    <section ref={ref} id="how" className="cflow">
      <div className="stage" style={{ '--top': sky.top, '--hor': sky.hor, '--ink': ink, '--p': p, '--mist': mist } as React.CSSProperties}>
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
          <ModelSlot name={avatar.name} form={f} /> {/* no photo crop here: the real model (buddy3d) is what comes to life; the capsule only stands in while it loads */}
          {avatar.model && <MascotSlot id="cs-flow-buddy" w={170} h={380} shot="full" twin model={avatar.model} away={f <= 0} className="buddy3d" label="" style={{ '--f': f } as React.CSSProperties} />}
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
  { who: '[client two]', what: 'custom avatar', when: '11/12/2026', text: '[REVIEW TEXT FROM A REAL CLIENT]', img: 7 },
  { who: '[client three]', what: 'custom video', when: '11/02/2026', text: '[A LONGER REVIEW FROM A CLIENT WHO HAD A LOT TO SAY ABOUT THE WHOLE THING]', img: 3 },
  { who: '[client four]', what: 'photo set', when: '10/28/2026', text: '[REVIEW TEXT]', img: 9 },
  { who: '[client five]', what: 'custom avatar', when: '10/21/2026', text: '[REVIEW TEXT FROM A REAL CLIENT]', img: 5 },
  { who: '[client six]', what: 'photo set', when: '10/09/2026', text: '[REVIEW TEXT FROM A REAL CLIENT, SHORT AND SWEET]', img: 8 },
  { who: '[client seven]', what: 'custom video', when: '09/30/2026', text: '[REVIEW TEXT FROM A REAL CLIENT]', img: 1 },
  { who: '[client eight]', what: 'photo set', when: '09/14/2026', text: '[REVIEW TEXT]', img: 10 },
  { who: '[client nine]', what: 'custom avatar', when: '09/02/2026', text: '[REVIEW TEXT FROM A REAL CLIENT]', img: 6 },
]
export function Constellation() {
  const [cur, setCur] = useState(0)
  const [hold, setHold] = useState<number | null>(null)
  const orbs = useRef<(HTMLButtonElement | null)[]>([])
  // The wheel walks the reviews only while the pointer is over the stage (and the stage fills the screen). At the first/last review
  // the wheel passes through, and a hint says how to get out: move the pointer off the stage and the page scrolls as usual.
  const ref = useRef<HTMLElement>(null)
  const [seen, setSeen] = useState(false)
  const [stuck, setStuck] = useState(false)
  const holdRef = useRef(hold)
  holdRef.current = hold
  const spin = useRef({ ang: 0, vel: 0, drag: false, x: 0 })
  const N = REVIEWS.length
  const curRef = useRef(0)
  curRef.current = cur
  const go = (k: number, wrap = true) => {
    const n = wrap ? (k + N) % N : Math.min(N - 1, Math.max(0, k))
    if (n === curRef.current) return
    spin.current.vel += (n - curRef.current) * (Math.PI * 2 / N) * 0.06
    setCur(n); curRef.current = n; setPose('blush')
  }
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let raf = 0, was = false, readyAt = 0, acc = 0, lastStep = 0, hintT: ReturnType<typeof setTimeout> | undefined
    const tick = () => {
      raf = 0
      const r = el.getBoundingClientRect()
      const on = r.top < innerHeight * 0.5 && r.bottom > innerHeight * 0.5
      if (on !== was) { was = on; setSeen(on); if (on) { setPose('readTag'); say('they said nice things ♡') } }
      const full = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) >= innerHeight * 0.9
      if (!full) readyAt = 0
      else if (!readyAt) readyAt = performance.now() + 450 // let the scroll that brought you here finish before the wheel is captured
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(tick) }
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || !readyAt || performance.now() < readyAt || document.documentElement.hasAttribute('data-fast')) return
      if (!(e.target instanceof Node) || !el.contains(e.target)) return
      const dir = Math.sign(e.deltaY)
      const c = curRef.current
      if (!dir || (dir > 0 && c >= N - 1) || (dir < 0 && c <= 0)) { acc = 0; setStuck(false); return } // ends: the page takes over
      e.preventDefault()
      acc += e.deltaY
      const now = performance.now()
      if (Math.abs(acc) > 60 && now - lastStep > 420) { go(c + dir, false); acc = 0; lastStep = now }
      setStuck(true)
      clearTimeout(hintT)
      hintT = setTimeout(() => setStuck(false), 2600)
    }
    tick()
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', onScroll)
    addEventListener('wheel', onWheel, { passive: false })
    return () => { removeEventListener('scroll', onScroll); removeEventListener('resize', onScroll); removeEventListener('wheel', onWheel); cancelAnimationFrame(raf); clearTimeout(hintT) }
  }, [N])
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
    <section ref={ref} id="reviews" className="cstars" style={{ '--n': N } as React.CSSProperties}>
      <div className="cstick" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up}>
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
      <span className="drag" aria-hidden="true">wheel to read · drag to spin</span>
      <MascotSlot id="cs-rev" w={240} h={420} shot="full" className="rvm" />
      <span className={stuck ? 'rhint on' : 'rhint'} aria-live="polite"><i aria-hidden="true">↓</i>move the cursor off the stage to keep scrolling</span>
      </div>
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
  const [seenRef] = useSeen<HTMLElement>(() => { setPose('leanIn'); say('go on, ask ♡') })
  return (
    <section id="faq" className="cask" ref={seenRef}>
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
