'use client'
// Products in depth, her desk with your order on the monitor, and the footer.
import { useEffect, useRef, useState } from 'react'
import MascotSlot from '../../../../(site)/components/MascotSlot'
import { usePin, useSeen, Split, setPose, say, type Pose } from '../kit'
import { Pat } from './scenes'
import { ModelSlot, type Avatar } from './cine'
import './cine2.css'

const PICS = [1, 2, 3, 4, 5, 6, 7].map((n) => `/images/journey/bg${n}.jpg`)
const ALLP = PICS
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))

/* ------------------------------------------------------------------ */
/* PRODUCTS: one at a time, everything it includes                     */
/* ------------------------------------------------------------------ */
const PRODUCTS: {
  key: string; name: string; price: number; from: boolean; how: string; time: string; pitch: string
  includes: string[]; need: string[]; steps: [string, string][]; addons: [string, number][]; good: string[]; pics: number[]; pose: Pose; line: string
}[] = [
  {
    key: 'photo', name: 'photo set', price: 25, from: false, how: 'fixed price', time: 'about a week',
    pitch: 'five shots of you, lit and posed by hand, in your world or one of mine.',
    includes: ['5 edited shots in 4k', 'two worlds to choose from', 'lighting and posing by me', 'two rounds of changes'],
    need: ['your avatar, public or shared', 'a mood or a few references', 'your world, if you have one'],
    steps: [['day 1', 'we plan the shoot'], ['day 3', 'the session in vrchat'], ['day 6', 'edits and your preview']],
    addons: [['rush, 48 h', 15], ['3 extra shots', 10], ['second outfit', 8]],
    good: ['profile pics', 'banners', 'a memory of you two'], pics: [2, 4, 6], pose: 'waveHero', line: 'photos? my favourite ♡',
  },
  {
    key: 'edit', name: 'avatar edit', price: 40, from: true, how: 'quote after review', time: 'about 5 days',
    pitch: 'outfits, toggles, shaders and fixes. your avatar, just how you pictured it.',
    includes: ['outfit swaps and toggles', 'shader and material fixes', 'a performance rank tune-up', 'the unity package back'],
    need: ['the .unitypackage or project', 'a list of what to change', 'your base license'],
    steps: [['day 1', 'i review it and quote'], ['day 2', 'the edit'], ['day 5', 'tested in vrchat, preview']],
    addons: [['rush, 48 h', 15], ['extra toggle', 5], ['phys bones setup', 12]],
    good: ['new outfits', 'broken uploads', 'quest versions'], pics: [1, 3, 5], pose: 'magnifier', line: 'let’s fix it up',
  },
  {
    key: 'video', name: 'custom video', price: 60, from: false, how: 'fixed price', time: '2 to 3 weeks',
    pitch: '15 to 60 seconds of you, planned, shot and cut like a little film.',
    includes: ['15 to 60 s in 4k', 'script and shots planned together', 'music and sound design', 'vertical and horizontal cuts'],
    need: ['your avatar', 'an idea or a script', 'music you like'],
    steps: [['day 1', 'script and storyboard'], ['week 1', 'shooting'], ['week 2', 'the edit and your preview']],
    addons: [['rush, 1 week', 25], ['extra 15 s', 15], ['a second cut', 10]],
    good: ['tiktoks', 'birthday surprises', 'your channel intro'], pics: [0, 2, 3], pose: 'sitWave', line: 'action ♡',
  },
]
function ProductBlock({ p, k }: { p: (typeof PRODUCTS)[number]; k: number }) {
  const [on, setOn] = useState<boolean[]>([false, false, false])
  const [pic, setPic] = useState(0)
  // these blocks are taller than the screen, so watch for a sliver of them, not half
  const ref = useRef<HTMLElement>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => { setSeen(e.isIntersecting); if (e.isIntersecting) { setPose(p.pose); say(p.line) } }, { rootMargin: '-35% 0px -35% 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [p])
  useEffect(() => {
    if (!seen) return
    const t = setInterval(() => setPic((v) => v + 1), 3200)
    return () => clearInterval(t)
  }, [seen])
  const total = p.price + p.addons.reduce((s, a, i) => s + (on[i] ? a[1] : 0), 0)
  return (
    <article ref={ref} id={p.key} className={`ppanel ${k % 2 ? 'alt' : ''} ${seen ? 'in' : ''}`}>
      <div className="pmwrap">
      <MascotSlot id={`cs-prod-${p.key}`} w={230} h={320} shot="bust" className="pmm" />
      <div className="pmedia">
        {p.pics.map((n, i) => <i key={n} className={i === pic % p.pics.length ? 'on' : ''} style={{ backgroundImage: `url(${PICS[n]})` }} />)}
        <span className="ptag"><b>{p.from ? 'from ' : ''}€{p.price}</b><small>{p.how} · {p.time}</small></span>
        <span className="pdots">{p.pics.map((n, i) => <i key={n} className={i === pic % p.pics.length ? 'on' : ''} />)}</span>
      </div>
      </div>
      <div className="pbody">
        <span className="pnum">{String(k + 1).padStart(2, '0')}</span>
        <h3>{p.name}</h3>
        <p className="pitch">{p.pitch}</p>
        <div className="pcols">
          <div><span className="kick">you get</span><ul className="get">{p.includes.map((x) => <li key={x}>{x}</li>)}</ul></div>
          <div><span className="kick">i need from you</span><ul className="need">{p.need.map((x) => <li key={x}>{x}</li>)}</ul></div>
          <div><span className="kick">how it goes</span><ol className="when">{p.steps.map(([d, t]) => <li key={d}><b>{d}</b>{t}</li>)}</ol></div>
        </div>
        <div className="pgood"><span className="kick">good for</span>{p.good.map((g) => <span key={g}>{g}</span>)}</div>
        <div className="pbuy">
          <div className="padd">
            <span className="kick">extras</span>
            {p.addons.map(([n, v], i) => (
              <label key={n} className={on[i] ? 'on' : ''}>
                <input type="checkbox" checked={on[i]} onChange={() => { setOn((o) => o.map((x, j) => (j === i ? !x : x))); say(on[i] ? 'okay, without' : `+€${v}, noted ♡`) }} />
                {n}<em>+€{v}</em>
              </label>
            ))}
          </div>
          <div className="ptotal">
            <span className="kick">{p.from ? 'starts at' : 'total'}</span>
            <b key={total}>€{total}</b>
            <small>half now, half before delivery</small>
            <a className="btnp" href={`#request-${p.key}`}>request a {p.name} →</a>
          </div>
        </div>
      </div>
    </article>
  )
}
export function Products() {
  return (
    <section id="order" className="cprod">
      <div className="phead">
        <span className="kick">what i make</span>
        <Split className="sh2" text="products" />
        <nav className="pindex" aria-label="products">
          {PRODUCTS.map((p, k) => (
            <a key={p.key} href={`#${p.key}`} onClick={(e) => { e.preventDefault(); const t = document.getElementById(p.key); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}>
              <small>{String(k + 1).padStart(2, '0')}</small>{p.name}<em>{p.from ? 'from ' : ''}€{p.price}</em>
            </a>
          ))}
        </nav>
      </div>
      {PRODUCTS.map((p, k) => <ProductBlock key={p.key} p={p} k={k} />)}
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* CONFIGURATOR: the real order form. Here she fills it in as you      */
/* scroll; the same component is the order flow on the real site.      */
/* ------------------------------------------------------------------ */
export type Draft = { type: number | null; idea: string; world: string; people: string; refs: number; extras: boolean[]; date: string; adult: boolean; terms: boolean; sent: boolean }
export const EMPTY: Draft = { type: null, idea: '', world: '', people: '', refs: 0, extras: [false, false, false], date: '', adult: false, terms: false, sent: false }
const STEPS_C = ['type', 'your idea', 'references', 'extras', 'send']
export function Configurator({ d, step, set, pressing }: { d: Draft; step: number; set?: (f: (d: Draft) => Draft) => void; pressing?: boolean }) {
  const p = d.type === null ? null : PRODUCTS[d.type]
  const total = p ? p.price + p.addons.reduce((s, a, i) => s + (d.extras[i] ? a[1] : 0), 0) : 0
  const ro = !set
  const upd = (f: (d: Draft) => Draft) => set?.(f)
  return (
    <div className="cfg" data-step={step}>
      <ol className="rail">
        {STEPS_C.map((s, k) => <li key={s} className={k < step ? 'done' : k === step ? 'now' : ''}><i>{k < step ? '✓' : k + 1}</i>{s}</li>)}
      </ol>
      <div className="pane" key={d.sent ? 'sent' : step}>
        {d.sent ? (
          <div className="sent">
            <span className="kick">request sent</span>
            <b>#0044</b>
            <p>you&apos;re in! the shop bot just sent you a dm with your spot in line.</p>
            <span className="spot">#3 in line · eta about 9 days</span>
          </div>
        ) : step === 0 ? (
          <>
            <h4>what are we making?</h4>
            <div className="types">
              {PRODUCTS.map((x, k) => (
                <button key={x.key} disabled={ro} className={d.type === k ? 'on' : ''} onClick={() => upd((v) => ({ ...v, type: k }))} data-k={k}>
                  <i style={{ backgroundImage: `url(${PICS[x.pics[0]]})` }} />
                  <b>{x.name}</b><small>{x.from ? 'from ' : ''}€{x.price} · {x.time}</small>
                </button>
              ))}
            </div>
          </>
        ) : step === 1 ? (
          <>
            <h4>tell me about it</h4>
            <label className="fld"><span>the mood, the pose, the story</span>
              <textarea readOnly={ro} value={d.idea} onChange={(e) => upd((v) => ({ ...v, idea: e.target.value }))} placeholder="a sunset on a rooftop, soft and a little sad…" rows={4} />
            </label>
            <div className="two">
              <div className="fld"><span>world</span><div className="seg">{['yours', 'mine'].map((w) => <button key={w} disabled={ro} className={d.world === w ? 'on' : ''} onClick={() => upd((v) => ({ ...v, world: w }))}>{w}</button>)}</div></div>
              <div className="fld"><span>people in it</span><div className="seg">{['just me', 'two', 'three +'].map((w) => <button key={w} disabled={ro} className={d.people === w ? 'on' : ''} onClick={() => upd((v) => ({ ...v, people: w }))}>{w}</button>)}</div></div>
            </div>
          </>
        ) : step === 2 ? (
          <>
            <h4>show me what you like</h4>
            <div className={`drop ${d.refs ? 'has' : ''}`}>
              {d.refs === 0 && <span>drop images here, or click to choose · up to 8</span>}
              {Array.from({ length: d.refs }, (_, k) => <i key={k} style={{ backgroundImage: `url(${ALLP[(k * 3 + 1) % ALLP.length]})`, '--r': `${(k % 2 ? 1 : -1) * (3 + k)}deg` } as React.CSSProperties} />)}
            </div>
            <small className="note">private. only you and i can see them.</small>
          </>
        ) : step === 3 ? (
          <>
            <h4>extras and timing</h4>
            <div className="xtras">
              {(p ?? PRODUCTS[0]).addons.map(([n, v], k) => (
                <button key={n} disabled={ro} className={d.extras[k] ? 'on' : ''} onClick={() => upd((x) => ({ ...x, extras: x.extras.map((e, j) => (j === k ? !e : e)) }))}><i />{n}<em>+€{v}</em></button>
              ))}
            </div>
            <label className="fld"><span>need it by (optional)</span><input readOnly={ro} value={d.date} onChange={(e) => upd((v) => ({ ...v, date: e.target.value }))} placeholder="no rush" /></label>
          </>
        ) : (
          <>
            <h4>all good?</h4>
            <div className="checks">
              <button disabled={ro} className={d.adult ? 'on' : ''} onClick={() => upd((v) => ({ ...v, adult: !v.adult }))}><i />i&apos;m 18 or older</button>
              <button disabled={ro} className={d.terms ? 'on' : ''} onClick={() => upd((v) => ({ ...v, terms: !v.terms }))}><i />i read the terms: 50% up front, no reselling, credit her</button>
            </div>
            <button className={`send ${pressing ? 'press' : ''}`} disabled={ro || !(d.adult && d.terms)} onClick={() => upd((v) => ({ ...v, sent: true }))}>
              <svg viewBox="0 0 24 24"><path d="M20 4.5a17 17 0 0 0-4.3-1.3l-.5 1a16 16 0 0 0-4.4 0l-.5-1A17 17 0 0 0 6 4.5C3.3 8.6 2.5 12.6 2.9 16.5a17 17 0 0 0 5.2 2.6l1.1-1.8-1.7-.8.4-.3a12 12 0 0 0 10.2 0l.4.3-1.7.8 1.1 1.8a17 17 0 0 0 5.2-2.6c.5-4.5-.8-8.5-3.1-12zM9.3 14.1c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2zm5.4 0c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2z" /></svg>
              sign in with discord and send
            </button>
          </>
        )}
      </div>
      <aside className="sum">
        <span className="kick">your order</span>
        <b className="t">{p ? p.name : 'nothing yet'}</b>
        <ul>
          <li><span>base</span><em>{p ? `${p.from ? 'from ' : ''}€${p.price}` : '·'}</em></li>
          {p && p.addons.map(([n, v], k) => d.extras[k] && <li key={n}><span>{n}</span><em>+€{v}</em></li>)}
          <li><span>references</span><em>{d.refs || '·'}</em></li>
          <li><span>world</span><em>{d.world || '·'}</em></li>
        </ul>
        <div className="tot"><span>total</span><b key={total}>€{total}</b></div>
        <small>{p ? `€${(total / 2).toFixed(2)} up front, the rest before delivery` : 'pick a type to see the price'}</small>
      </aside>
    </div>
  )
}

const IDEA = 'a sunset on a rooftop, me sitting on the edge with my legs hanging, soft and a little sad ♡'
// what she does at each beat, where she stands (relative to the configurator), and what the form looks like
const CBEATS: { pose: Pose; line: string; cap: string; at: { l: string; t: string } }[] = [
  { pose: 'reachRow', line: 'photos, obviously', cap: 'first, what are we making. three types, each with its own price and time.', at: { l: '4%', t: '-6%' } },
  { pose: 'holdSign', line: 'tell me everything ♡', cap: 'then your idea. every type asks its own questions.', at: { l: '-12%', t: '6%' } },
  { pose: 'paperPlane', line: 'yoink, yoink, yoink', cap: 'your references go straight to her. private, only you two see them.', at: { l: '-14%', t: '14%' } },
  { pose: 'boopBack', line: 'boop. boop!', cap: 'extras and a date if you need one. the total updates as you go.', at: { l: '18%', t: '18%' } },
  { pose: 'slamDrawer', line: 'send it!', cap: 'sign in with discord and send. no payment yet, she reviews it first.', at: { l: '58%', t: '22%' } },
  { pose: 'blush', line: 'see you in your dms ♡', cap: 'done. the bot dms you your spot in line, and your order page goes live.', at: { l: '70%', t: '-4%' } },
]
export function OrderRoom({ buddy, avatar }: { buddy: boolean; avatar: Avatar }) {
  const [ref, p] = usePin<HTMLElement>()
  const n = CBEATS.length
  const x = p * n
  const i = Math.min(n - 1, Math.floor(x))
  const lp = clamp(x - i)
  const active = p > 0 && p < 1
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { if (active) { setPose(CBEATS[i].pose); say(CBEATS[i].line) } }, [i, active])
  // the form, as she has filled it in at this point of the scroll
  const d: Draft = {
    type: i > 0 || lp > 0.45 ? 0 : null,
    idea: i < 1 ? '' : i > 1 ? IDEA : IDEA.slice(0, Math.round(clamp(lp * 1.3) * IDEA.length)),
    world: i > 1 || (i === 1 && lp > 0.8) ? 'mine' : '',
    people: i > 1 || (i === 1 && lp > 0.9) ? 'just me' : '',
    refs: i < 2 ? 0 : i > 2 ? 4 : Math.min(4, Math.floor(lp * 5)),
    extras: [i > 3 || (i === 3 && lp > 0.3), false, i > 3 || (i === 3 && lp > 0.6)],
    date: i > 3 || (i === 3 && lp > 0.85) ? 'before dec 20' : '',
    adult: i > 4 || (i === 4 && lp > 0.2), terms: i > 4 || (i === 4 && lp > 0.4),
    sent: i === 5,
  }
  const step = Math.min(4, i)
  const pressing = i === 4 && lp > 0.7
  useEffect(() => {
    if (!pressing || !box.current) return
    box.current.animate([{ transform: 'none' }, { transform: 'translateY(8px)' }, { transform: 'translateY(-2px)' }, { transform: 'none' }], { duration: 400, easing: 'cubic-bezier(.34,1.56,.64,1)' })
  }, [pressing])
  // your turn: the same form, but yours to fill
  const [mine, setMine] = useState<Draft | null>(null)
  const [myStep, setMyStep] = useState(0)
  const b = CBEATS[i]
  return (
    <section ref={ref} id="order-page" className={`corder c${i}`}>
      <div className="stage">
        <div className="otext">
          <span className="kick">ordering</span>
          <h2 className="sh2">she&apos;ll show<br />you how</h2>
          <p key={i}>{b.cap}</p>
          <button className="ghost" onClick={() => { setMine({ ...EMPTY }); setMyStep(0) }}>skip, let me do it →</button>
        </div>
        <div className="cbox" ref={box}>
          <MascotSlot id="cs-order" w={240} h={400} shot="full" className="om" style={{ left: b.at.l, top: b.at.t }} />
          <Configurator d={d} step={step} pressing={pressing} />
          {i === 2 && <span className="toss" key={d.refs} aria-hidden="true" style={{ backgroundImage: `url(${ALLP[(d.refs * 3 + 1) % ALLP.length]})` }} />}
          {i === 5 && <div className="party" aria-hidden="true">{Array.from({ length: 24 }, (_, k) => <i key={k} style={{ '--k': k } as React.CSSProperties} />)}</div>}
        </div>
        <span className="can" aria-hidden="true"><b>MANGO</b><i /><i /></span>
        {buddy && <div className="buddy b-order"><ModelSlot name={avatar.name} /></div>}
      </div>
      {mine && (
        <div className="mine" role="dialog" aria-label="your order">
          <div className="minebox">
            <button className="x" onClick={() => setMine(null)} aria-label="close">✕</button>
            <Configurator d={mine} step={myStep} set={(f) => setMine((v) => f(v ?? EMPTY))} />
            <div className="minenav">
              <button className="ghost" disabled={myStep === 0} onClick={() => setMyStep((s) => s - 1)}>← back</button>
              {myStep < 4 && <button className="btnp" disabled={myStep === 0 && mine.type === null} onClick={() => setMyStep((s) => s + 1)}>next →</button>}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* FOOTER: last call, links, and her sitting on the wordmark            */
/* ------------------------------------------------------------------ */
export function Footer({ buddy, avatar }: { buddy: boolean; avatar: Avatar }) {
  return (
    <footer className="cfoot">
      <div className="last">
        <Split className="sh2" text="ready when you are" />
        <div className="lrow">
          <a className="btnp" href="#order">request a slot</a>
          <a className="ghost" href="#faq">or ask me something ↑</a>
        </div>
      </div>
      <div className="fgrid">
        <div>
          <span className="kick">commissions</span>
          <a href="#order">products</a><a href="#how">how it works</a><a href="#order-page">your order</a><a href="#faq">questions</a><a href="#tos">terms</a>
        </div>
        <div>
          <span className="kick">find me</span>
          <a href="#discord">discord</a><a href="#x">x / twitter</a><a href="#bsky">bluesky</a><a href="#kofi">ko-fi</a><a href="/">reokiy.com</a>
        </div>
        <div>
          <span className="kick">right now</span>
          <span className="now"><i className="live" />open · 3 slots</span>
          <span>about 2 weeks per order</span>
          <span>replies within a day</span>
        </div>
        <div className="small">
          <span className="kick">the fine print</span>
          <span>18+ only. 50% up front. no reselling. credit me when you post.</span>
        </div>
      </div>
      <div className="mark">
        <div className="sit">
          <MascotSlot id="cs-foot" w={240} h={420} shot="full" className="sftm" />
          <Pat className="pat-foot" />
          {buddy && <div className="buddy b-foot"><ModelSlot name={avatar.name} /></div>}
        </div>
        <span className="word" aria-label="reokiy">{[...'reokiy'].map((c, k) => <i key={k}>{c}</i>)}</span>
      </div>
      <div className="legal"><span>© 2026 reokiy</span><span>made by hand in vrchat ♡</span><a href="#top">back to top ↑</a></div>
    </footer>
  )
}
