'use client'
// How it works (a day in the studio with order #0043), her desk, discord reviews, and "touch her" spots.
import { useEffect, useMemo, useRef, useState } from 'react'
import MascotSlot from '../../../../(site)/components/MascotSlot'
import { usePin, useSeen, setPose, say, type Pose } from '../kit'
import './scenes.css'

const PICS = [1, 2, 3, 4, 5, 6, 7].map((n) => `/images/journey/bg${n}.webp`)

/* ------------------------------------------------------------------ */
/* touch her: headpats, pokes, a different reaction every time        */
/* ------------------------------------------------------------------ */
const PATS: { pose: Pose; line: string }[] = [
  { pose: 'rubHead', line: 'hehe, headpats ♡' },
  { pose: 'blush', line: 'h-hey!' },
  { pose: 'boopBack', line: 'boop back!' },
  { pose: 'cheekyCover', line: 'stop it~' },
  { pose: 'flail', line: 'okay okay i’m awake' },
]
export function Pat({ className }: { className: string }) {
  const [n, setN] = useState(0)
  const [hearts, setHearts] = useState<{ id: number; x: number; y: number }[]>([])
  const pat = (e: React.MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const r0 = PATS[n % PATS.length]
    setPose(r0.pose)
    say(n >= 9 ? `${n + 1} headpats… she’s melting` : r0.line)
    setN((v) => v + 1)
    const id = Date.now()
    setHearts((h) => [...h.slice(-6), { id, x: e.clientX - r.left, y: e.clientY - r.top }])
  }
  return (
    <button className={`pat ${className}`} onClick={pat} aria-label="give her a headpat">
      {hearts.map((h) => <i key={h.id} style={{ left: h.x, top: h.y }}>♡</i>)}
    </button>
  )
}

/* ------------------------------------------------------------------ */
/* a dialog box, visual-novel style, with a typewriter                 */
/* ------------------------------------------------------------------ */
function Dialog({ text, who = 'reokiy' }: { text: string; who?: string }) {
  const [shown, setShown] = useState('')
  useEffect(() => {
    let k = 0
    setShown('')
    const t = setInterval(() => { k++; setShown(text.slice(0, k)); if (k >= text.length) clearInterval(t) }, 22)
    return () => clearInterval(t)
  }, [text])
  return (
    <div className="dlg glass">
      <span className="who">{who}</span>
      <p>{shown}<i className="caret" /></p>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* HOW IT WORKS                                                       */
/* ------------------------------------------------------------------ */
type Room = { key: string; title: string; pose: Pose; x: number; lines: string[] }
const ROOMS: Room[] = [
  { key: 'inbox', title: 'your request lands', pose: 'readTag', x: 30, lines: ['ooh, mail! a new request just flew in…', 'a photo set, cute outfit, sunset world. i love it already ♡'] },
  { key: 'pay', title: 'half up front', pose: 'countCash', x: 70, lines: ['*bzzt* payment received!', 'half now, half at the end. you always see it on your order.'] },
  { key: 'shoot', title: 'the shoot', pose: 'waveHero', x: 50, lines: ['lights… camera…', 'go on, press the shutter. i’m ready ♡'] },
  { key: 'edit', title: 'the edit', pose: 'magnifier', x: 24, lines: ['now the magic part.', 'colour, light, a little extra red in the hair…'] },
  { key: 'preview', title: 'your preview', pose: 'holdCup', x: 72, lines: ['here’s your preview!', 'love it, or want changes? two rounds are free.'] },
  { key: 'deliver', title: 'it’s yours', pose: 'sitWave', x: 30, lines: ['and now… look who’s coming to life', 'here’s your code. thank you for trusting me ♡'] },
]
const N = ROOMS.length
// random events: each visit picks two
const EVENTS = [
  { key: 'cat', room: 0, line: 'is that… a cat? how did you get in here' },
  { key: 'bulb', room: 2, line: 'eek! the bulb popped. one sec…' },
  { key: 'drop', room: 2, line: 'nobody saw that.' },
  { key: 'spill', room: 3, line: 'my tea! NOT on the tablet…' },
  { key: 'ping', room: 4, line: 'they’re asking "are you done yet?" lol' },
  { key: 'cat2', room: 3, line: 'the cat is on my desk again' },
]
const STATUS_BY_ROOM = ['in line', 'deposit paid', 'in work', 'in work', 'preview', 'delivered']

function Figure({ form = 1 }: { form?: number }) {
  return (
    <svg className="figure" viewBox="0 0 120 300" aria-hidden="true" style={{ '--f': form } as React.CSSProperties}>
      <circle cx="60" cy="40" r="26" pathLength={1} />
      <path pathLength={1} d="M38 70h44l10 90-12 4-6 120h-14l-2-92-2 92H42l-6-120-12-4z" />
      <path pathLength={1} d="M38 74 16 150l10 4 22-66M82 74l22 76-10 4-22-66" />
    </svg>
  )
}

export function HowItWorks({ avatar, onJoin }: { avatar: { name: string; for: string; pose: Pose; line: string }; onJoin: () => void }) {
  const [ref, p] = usePin<HTMLElement>()
  const i = Math.min(N - 1, Math.floor(p * N))
  const local = p * N - i
  const room = ROOMS[i]
  const events = useMemo(() => [...EVENTS].sort(() => Math.random() - 0.5).slice(0, 2), [])
  const ev = events.find((e) => e.room === i && local > 0.55)
  const [choice, setChoice] = useState<'love' | 'changes' | null>(null)
  const [shots, setShots] = useState<number[]>([])
  const [mouse, setMouse] = useState({ x: 0, y: 0 })
  const [joined, setJoined] = useState(false)
  const [env, setEnv] = useState(false)

  // what she says: first line, second line after half the room, an event line wins
  let line = local < 0.45 ? room.lines[0] : room.lines[1]
  if (ev) line = ev.line
  if (i === 4 && choice === 'changes') line = local < 0.7 ? 'hmph… okay, redder hair coming up' : 'better? i think it’s better ♡'
  if (i === 4 && choice === 'love') line = 'yay! you have great taste ♡'
  if (i === 5 && joined) line = avatar.line

  const last = useRef(-1)
  useEffect(() => {
    if (p <= 0 || p >= 1 || i === last.current) return
    last.current = i
    setPose(room.pose)
  }, [i, p, room.pose])
  useEffect(() => { if (ev) setPose(ev.key === 'drop' ? 'flail' : ev.key === 'spill' ? 'flail' : 'stareTry') }, [ev])
  const form = i === 5 ? Math.min(1, local / 0.55) : 0
  const pof = i === 5 && local > 0.56 && local < 0.7
  useEffect(() => { if (i === 5 && local > 0.58 && !joined) { setJoined(true); onJoin(); setPose(avatar.pose) } }, [i, local, joined, onJoin, avatar.pose])

  const shoot = () => { setShots((s) => [...s.slice(-3), Date.now()]); setPose('cheekyCover') }
  const move = (e: React.MouseEvent) => setMouse({ x: e.clientX / innerWidth - 0.5, y: e.clientY / innerHeight - 0.5 })
  const par = (d: number) => ({ transform: `translate(${mouse.x * d}px, ${mouse.y * d * 0.5}px)` })

  return (
    <section ref={ref} className="hiw" id="how">
      <div className={`stage room-${room.key}`} onMouseMove={move}>
        {/* far wall, mid props, near props: three layers that drift with the mouse */}
        <div className="far" style={par(-12)} />
        <div className="rooms">
          {/* 0 inbox: a window, a paper plane flies in, post-its pile up */}
          <div className={`rm r0 ${i === 0 ? 'on' : ''}`}>
            <div className="window" style={par(-20)}><span className="moon" /><span className="stars" /></div>
            <div className="plane" style={{ '--t': i === 0 ? Math.min(1, local * 2.2) : 1 } as React.CSSProperties}>✉</div>
            <div className="wall">{['photo set', 'sunset world', 'cute outfit', '2 poses', 'by friday?'].map((t, k) => <span key={t} className={`postit ${i === 0 && local > 0.3 + k * 0.08 ? 'in' : ''}`} style={{ '--k': k } as React.CSSProperties}>{t}</span>)}</div>
          </div>
          {/* 1 payment: a phone buzzes, a pig dances */}
          <div className={`rm r1 ${i === 1 ? 'on' : ''}`}>
            <div className={`phone ${i === 1 && local > 0.15 ? 'buzz' : ''}`} style={par(16)}>
              <span className="notif">paypal · payment received<b>€17.50</b><small>order #0043 · 50%</small></span>
            </div>
            <div className={`pig ${i === 1 && local > 0.45 ? 'dance' : ''}`}><span className="slot" /><i className="coin" /></div>
          </div>
          {/* 2 shoot: softboxes, a shutter you press */}
          <div className={`rm r2 ${i === 2 ? 'on' : ''}`}>
            <div className={`soft l ${ev?.key === 'bulb' ? 'off' : ''}`} style={par(10)} /><div className="soft r" style={par(10)} />
            <div className={`camrig ${ev?.key === 'drop' ? 'dropped' : ''}`}><span className="cam" /><span className="legs" /></div>
            <button className="shutter" onClick={shoot} aria-label="press the shutter"><span /></button>
            <div className="polas">{shots.map((t, k) => <span key={t} className="pola" style={{ backgroundImage: `url(${PICS[k % 7]})`, '--k': k } as React.CSSProperties} />)}</div>
          </div>
          {/* 3 edit: a huge monitor, layers slide in, a brush works */}
          <div className={`rm r3 ${i === 3 ? 'on' : ''}`}>
            <div className="monitor" style={par(8)}>
              <div className="canvas">
                <span className="layer base" style={{ backgroundImage: `url(${PICS[4]})`, opacity: 1 }} />
                <span className="layer tone" style={{ opacity: i === 3 ? Math.min(1, local * 2) : 1 }} />
                <span className="layer glow" style={{ opacity: i === 3 ? Math.max(0, local * 2 - 0.8) : 1 }} />
                <span className="brush" style={{ left: `${20 + Math.sin(local * 12) * 30 + 30}%`, top: `${30 + Math.cos(local * 9) * 20}%` }} />
              </div>
              <div className="layers">{['base', 'colour', 'light', 'hair: redder'].map((l, k) => <span key={l} className={i === 3 && local > k * 0.22 ? 'in' : ''}>{l}</span>)}</div>
            </div>
            <div className={`tea ${ev?.key === 'spill' ? 'spill' : ''}`}><span className="steam" /></div>
          </div>
          {/* 4 preview: her phone with your preview, you choose */}
          <div className={`rm r4 ${i === 4 ? 'on' : ''}`}>
            <div className="bigphone" style={par(14)}>
              <span className="pv" style={{ backgroundImage: `url(${PICS[2]})`, filter: choice === 'changes' ? 'hue-rotate(-20deg) saturate(1.4)' : 'none' }} />
              <div className="pick">
                <button className={choice === 'love' ? 'on' : ''} onClick={() => { setChoice('love'); setPose('blush') }}>love it ♡</button>
                <button className={choice === 'changes' ? 'on' : ''} onClick={() => { setChoice('changes'); setPose('stareTry') }}>changes</button>
              </div>
            </div>
          </div>
          {/* 5 delivery: the avatar forms, pof, the envelope */}
          <div className={`rm r5 ${i === 5 ? 'on' : ''}`}>
            <div className="pedestal" />
            <div className={`alive ${joined ? 'done' : ''}`}>
              <div className="scan" style={{ top: `${(1 - Math.min(1, form / 0.66)) * 100}%`, opacity: form > 0 && form < 0.66 ? 1 : 0 }} />
              <Figure form={joined ? 1 : form} />
            </div>
            {pof && <div className="pof" />}
            <button className={`envelope ${env ? 'open' : ''}`} onClick={() => setEnv((v) => !v)}>
              <b>#0043</b><span>{env ? 'your files are inside' : 'open me'}</span><code>REDEEM-7Q4K</code>
            </button>
          </div>
        </div>
        {/* events that wander in */}
        {ev && (ev.key === 'cat' || ev.key === 'cat2') && <div className="cat" key={`cat${i}`}><svg viewBox="0 0 120 70" aria-hidden="true"><path d="M10 60c0-20 15-32 40-32h30l8-14 6 12 6-12 4 18c6 4 8 12 6 20l-4 8H86l-4-8-30 2-6 8H34l-4-8c-8 0-14-2-20 6z" /></svg></div>}
        {ev?.key === 'ping' && <div className="toast glass" key="ping">@you: are you done yet??</div>}

        <div className="wipe" key={`w${i}`} />
        <div className={`flashfx ${pof ? 'on' : ''}`} />

        {/* the example order, pinned in the corner, updates as you go */}
        <aside className="order glass">
          <span className="kick">example order</span>
          <b>#0043 · photo set</b>
          <div className="bar">{ROOMS.map((r, k) => <i key={r.key} className={k <= i ? 'on' : ''} />)}</div>
          <span className="st">{STATUS_BY_ROOM[i]}</span>
          <span className="pay">{i >= 5 ? '€35 paid ✓' : i >= 1 ? '€17.50 of €35 paid' : 'not paid yet'}</span>
        </aside>

        <div className="rt"><span className="kick">how it works · {String(i + 1).padStart(2, '0')} / {String(N).padStart(2, '0')}</span><h2>{room.title}</h2></div>
        <Dialog text={line} />
        <MascotSlot id="cs-how" w={320} h={600} shot="full" className="hm" style={{ left: `${room.x}%` }} />
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* YOUR ORDER PAGE: her desk, a real creator studio at night           */
/* ------------------------------------------------------------------ */
const STATUS = ['new', 'deposit paid', 'in work', 'preview', 'delivered']
const DESK_POSE: Pose[] = ['leanIn', 'countCash', 'magnifier', 'holdCup', 'sitWave']
const DESK_LINE = ['new order! let’s see…', 'paid! okay, starting now', 'in the zone. do not disturb', 'preview’s up, check your dms', 'delivered! *collapses*']
const PINGS = ['shop bot · dm sent to @you', 'paypal · €17.50 received', 'unity · build finished', 'discord · @you: omg', 'vrchat · upload complete']
export function Desk({ buddy }: { buddy: boolean }) {
  const [st, setSt] = useState(0)
  const [ref, seen] = useSeen<HTMLElement>(() => { setPose(DESK_POSE[st]); say(DESK_LINE[st]) })
  const pick = (k: number) => { setSt(k); setPose(DESK_POSE[k]); say(DESK_LINE[k]) }
  // a clock that ticks, keys that light up as she types, a notification now and then
  const [now, setNow] = useState('')
  const [key, setKey] = useState(0)
  const [ping, setPing] = useState(0)
  useEffect(() => {
    if (!seen) return
    const tick = () => setNow(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))
    tick()
    const a = setInterval(tick, 15000)
    const b = setInterval(() => setKey(Math.floor(Math.random() * 36)), 140)
    const c = setInterval(() => setPing((n) => n + 1), 3200)
    return () => { clearInterval(a); clearInterval(b); clearInterval(c) }
  }, [seen])
  const cans = st + 1
  return (
    <section ref={ref} className={`desk st${st}`} id="order-page">
      <div className="dtext">
        <span className="kick">your order page</span>
        <h2 className="sh2">my desk,<br />your order</h2>
        <p>this is where your order lives. i&apos;m set up to take your payment and start right away, and you see what i see: status, payments, our chat.</p>
        <div className="sbtn">{STATUS.map((s, k) => <button key={s} className={k === st ? 'on' : k < st ? 'done' : ''} onClick={() => pick(k)}>{s}</button>)}</div>
      </div>
      <div className="studio">
        {/* back wall: led strip, posters, window with city, shelf with figures, acoustic panels */}
        <div className="led" />
        <div className="panels">{Array.from({ length: 6 }, (_, k) => <i key={k} />)}</div>
        <div className="poster p1"><span>reokiy</span><small>vrchat · 2026</small></div>
        <div className="poster p2" style={{ backgroundImage: `url(${PICS[3]})` }} />
        <div className="window"><span className="sky" /><span className="moon" /><span className="city">{Array.from({ length: 14 }, (_, k) => <i key={k} style={{ '--k': k } as React.CSSProperties} />)}</span><span className="rain" /></div>
        <div className="shelf"><span className="fig a" /><span className="fig b" /><span className="fig c" /><span className="plant"><i /><i /><i /></span></div>
        <div className="clock">{now}</div>
        <div className="neon">open ♡</div>

        {/* her, sitting behind the desk, and the avatar that joined */}
        <MascotSlot id="cs-desk" w={380} h={520} shot="bust" className="dm" />
        {buddy && <div className="buddy b-desk"><Figure /></div>}
        <div className="chair" />

        {/* dual monitors on arms */}
        <div className="mon left">
          <div className="scr viewport">
            <span className="vtitle">unity · avatar_0043.scene</span>
            <span className="grid3d" />
            <span className="wire"><Figure /></span>
            <span className="gizmo"><i /><i /><i /></span>
          </div>
        </div>
        <div className="mon main">
          <div className="scr ui">
            <div className="top"><b>#0043</b><span>photo set · @you</span><em className={`pill s${st}`}>{STATUS[st]}</em></div>
            <div className="prog"><i style={{ width: `${(st / 4) * 100}%` }} /></div>
            <div className="cols">
              <div className="pv" style={{ backgroundImage: `url(${PICS[5]})`, filter: `blur(${(4 - st) * 3}px) grayscale(${1 - st / 4})` }} />
              <div className="chat">
                <span className="m her">{DESK_LINE[st]}</span>
                {st >= 3 && <span className="m you">omg yes!!</span>}
                <span className="m bot">shop bot · dm sent ✓</span>
              </div>
            </div>
            <div className="money"><span>€35</span><span>{st >= 4 ? 'paid in full ✓' : st >= 1 ? '€17.50 paid' : 'deposit pending'}</span></div>
            <span className="cursor" />
          </div>
        </div>
        <div className="toastd" key={ping}>{PINGS[ping % PINGS.length]}</div>

        {/* the desk top */}
        <div className="top">
          <div className="kb">{Array.from({ length: 36 }, (_, k) => <i key={k} className={k === key ? 'hit' : ''} />)}</div>
          <span className="mouse" />
          <span className="pad" />
          <span className="tabletd"><i /></span>
          <span className="mic"><i /></span>
          <span className="phones" />
          <span className="tea"><span className="steam" /></span>
          <span className="sticky s1">#0043 ♡</span>
          <span className="sticky s2">reply to dms!</span>
          <span className="paybox">{st >= 1 ? 'deposit ✓' : 'deposit?'}</span>
          <div className="cans">{Array.from({ length: cans }, (_, k) => <span key={k} className="can sm" style={{ '--k': k } as React.CSSProperties}><b>MANGO</b></span>)}</div>
        </div>
        <div className="tower"><i className="fan" /><i className="fan" /><span className="glow" /></div>
        <div className="front" />
        {st === 4 && <div className="party">{Array.from({ length: 28 }, (_, k) => <i key={k} style={{ '--k': k } as React.CSSProperties} />)}</div>}
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* REVIEWS: messages in a discord channel                              */
/* ------------------------------------------------------------------ */
const MSGS = [
  { who: '[client]', when: 'today at 21:04', text: '[REVIEW TEXT FROM A REAL CLIENT]', react: '♡ 12' },
  { who: '[client]', when: 'yesterday at 18:30', text: '[REVIEW TEXT FROM A REAL CLIENT]', react: '✦ 8', img: 3 },
  { who: '[client]', when: '11/02/2026', text: '[REVIEW TEXT]', react: '♡ 21' },
  { who: '[client]', when: '10/28/2026', text: '[REVIEW TEXT FROM A REAL CLIENT]', react: '♡ 5' },
  { who: 'reokiy', when: 'just now', text: 'you guys are the best ♡', react: '♡ 40', me: true },
]
export function Reviews() {
  const [shown, setShown] = useState(0)
  const [ref, seen] = useSeen<HTMLElement>()
  useEffect(() => {
    if (!seen) return
    setPose('readTag')
    let k = 0
    const t = setInterval(() => { k++; setShown(k); if (k === MSGS.length) { setPose('blush'); say('aww, stop it ♡'); clearInterval(t) } }, 900)
    return () => clearInterval(t)
  }, [seen])
  return (
    <section ref={ref} className="dreviews" id="reviews">
      <div className="dhead"><span className="kick">happy clients</span><h2 className="sh2">they said</h2></div>
      <div className="chan">
        <div className="chead"><b># reviews</b><span>straight from the server</span></div>
        <div className="list">
          {MSGS.map((m, k) => (
            <div key={k} className={`msg ${k < shown ? 'in' : ''} ${m.me ? 'me' : ''}`}>
              <span className="av" />
              <div>
                <span className="meta"><b>{m.who}</b><small>{m.when}</small></span>
                <p>{m.text}</p>
                {m.img !== undefined && <span className="att" style={{ backgroundImage: `url(${PICS[m.img]})` }} />}
                <span className="rx">{m.react}</span>
              </div>
            </div>
          ))}
          {shown < MSGS.length && <div className="typing"><i /><i /><i /> someone is typing…</div>}
        </div>
      </div>
      <MascotSlot id="cs-rev" w={280} h={520} shot="full" className="rvm" />
    </section>
  )
}
