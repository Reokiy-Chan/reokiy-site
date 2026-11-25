'use client'
import { useEffect, useRef, useState } from 'react'
import MascotSlot from '../../../../(site)/components/MascotSlot'
import { Shell, Split, usePin, useSeen, setPose, say, TYPES, ADDONS, STEPS, FAQ, TOS, type Pose } from '../kit'
import './guide.css'

const SCENE: { pose: Pose; line: string; x: string; tint: string }[] = [
  { pose: 'readTag', line: 'tell me everything!', x: '66%', tint: 'var(--straw)' },
  { pose: 'takeTag', line: 'here’s your number', x: '22%', tint: 'var(--lilac)' },
  { pose: 'countCash', line: 'half now, half later', x: '68%', tint: 'var(--amber)' },
  { pose: 'plugCord', line: 'i’ll dm you ♡', x: '24%', tint: 'var(--dusk)' },
  { pose: 'staple', line: 'approved!', x: '66%', tint: 'var(--rose)' },
  { pose: 'openCapsule', line: 'ta-da ♡', x: '50%', tint: 'var(--straw)' },
]
const TYPE_POSE: Pose[] = ['holdCup', 'magnifier', 'paperPlane']
const TYPE_LINE = ['a photo set? cute ♡', 'ooh, an edit', 'lights, camera…']
const STATUS = ['in line', 'deposit paid', 'in work', 'preview', 'delivered']
const STATUS_POSE: Pose[] = ['dozeCounter', 'countCash', 'readTag', 'blush', 'sitWave']
const STATUS_LINE = ['zzz… soon!', 'thank you ♡', 'on it!', 'peek?', 'enjoy ♡']
const REVIEWS = ['[REVIEW TEXT FROM A REAL CLIENT]', '[REVIEW TEXT FROM A REAL CLIENT]', '[REVIEW TEXT FROM A REAL CLIENT]', '[REVIEW TEXT FROM A REAL CLIENT]']

export default function Guide() {
  const [heroRef] = useSeen<HTMLElement>(() => { setPose('leanIn'); setTimeout(() => say('wanna commission me? ♡'), 600) })

  // the story: one pinned scene per step
  const [storyRef, p] = usePin<HTMLElement>()
  const i = Math.min(5, Math.floor(p * 6))
  const local = p * 6 - i
  const side = SCENE[i].x === '22%' || SCENE[i].x === '24%' ? '52%' : '7vw'
  const last = useRef(-1)
  useEffect(() => {
    if (p <= 0 || p >= 1 || i === last.current) return
    last.current = i
    setPose(SCENE[i].pose)
    say(SCENE[i].line)
  }, [i, p])

  // juggling queue
  const [qRef] = useSeen<HTMLElement>(() => { setPose('catchCapsule'); say('3 in line, juggling!') })

  // types
  const [tRef] = useSeen<HTMLElement>(() => setPose('idle'))
  const hoverType = (k: number) => { setPose(TYPE_POSE[k]); say(TYPE_LINE[k]) }

  // order card
  const [st, setSt] = useState(2)
  const [oRef] = useSeen<HTMLElement>(() => { setPose(STATUS_POSE[st]); say(STATUS_LINE[st]) })
  const pick = (k: number) => { setSt(k); setPose(STATUS_POSE[k]); say(STATUS_LINE[k]) }

  // reviews she reads out
  const [shown, setShown] = useState(0)
  const [rRef, rSeen] = useSeen<HTMLElement>()
  useEffect(() => {
    if (!rSeen) return
    setPose('readTag')
    let k = 0
    const t = setInterval(() => { k++; setShown(k); say(k % 2 ? 'aww ♡' : '*reads it out*'); if (k >= REVIEWS.length) clearInterval(t) }, 1400)
    return () => clearInterval(t)
  }, [rSeen])

  return (
    <Shell name="guide">
      {/* HERO: her face fills the screen bottom, she asks you */}
      <section ref={heroRef} className="ghero">
        <div className="gtitle">
          <span className="kick">commissions</span>
          <Split as="h1" className="sh2" text={'let me\nshow you'} />
          <p>i'll walk you through it, from your idea to your files. it takes about a minute ♡</p>
          <div className="row"><a className="btnp" href="#order">request a slot</a><a className="ghost" href="#how">how it works ↓</a></div>
        </div>
        <MascotSlot id="cg-hero" w={560} h={640} shot="bust" className="ghm" />
      </section>

      {/* STORY: six pinned scenes, she runs each gag */}
      <section ref={storyRef} className="gstory" id="how">
        <div className="stick" style={{ background: SCENE[i].tint }}>
          <span className="bignum" key={`n${i}`}>{i + 1}</span>
          <div className="gcopy" key={`c${i}`} style={{ left: side }}>
            <span className="kick">step {i + 1} of 6</span>
            <h2 className="gh">{STEPS[i].t}</h2>
            <p>{STEPS[i].d}</p>
          </div>
          <div className={`prop p${i}`} style={{ '--l': local, left: side } as React.CSSProperties}>
            {i === 0 && <div className="scroll"><i /><i /><i /><i /></div>}
            {i === 1 && <div className="ticket">#0043</div>}
            {i === 2 && <div className="jar"><b className="coin" /><b className="coin c2" /><span>50%</span></div>}
            {i === 3 && <div className="dms"><span>first sketch?</span><span>yes please!!</span><span>on it ♡</span></div>}
            {i === 4 && <div className="stamp">approved</div>}
            {i === 5 && <div className="gift"><b className="lid" /><span>REDEEM-7Q4K</span></div>}
          </div>
          <div className="gbar"><i style={{ width: `${p * 100}%` }} /></div>
          <MascotSlot id="cg-story" w={320} h={600} shot="full" className="gsm" style={{ left: SCENE[i].x }} />
        </div>
      </section>

      {/* QUEUE: she juggles one capsule per order in line */}
      <section ref={qRef} className="gqueue">
        <div className="juggle">{[0, 1, 2].map((k) => <i key={k} style={{ animationDelay: `${-k * 0.6}s` }} />)}</div>
        <MascotSlot id="cg-queue" w={300} h={560} shot="full" className="gqm" />
        <div className="qtext">
          <span className="kick"><i className="live" /> live queue</span>
          <div className="qbig"><b>2</b><small>in progress</small></div>
          <div className="qbig"><b>3</b><small>in line</small></div>
          <div className="qbig"><b>~2 wk</b><small>if you ask today</small></div>
        </div>
      </section>

      {/* TYPES: she reacts to what you point at */}
      <section ref={tRef} className="gtypes" id="order">
        <span className="kick">what are we making?</span>
        <Split className="sh2" text="pick one" />
        <div className="tlist">
          {TYPES.map((t, k) => (
            <a key={t.key} href={`#${t.key}`} className="trow" onMouseEnter={() => hoverType(k)} onFocus={() => hoverType(k)}>
              <b>{t.name}</b><span>{t.blurb}<small>{t.time} · {t.how}</small></span><em>{t.price}</em>
            </a>
          ))}
        </div>
        <div className="addons">{ADDONS.map((a) => <span key={a} className="pill">{a}</span>)}</div>
        <MascotSlot id="cg-types" w={300} h={560} shot="full" className="gtm" />
      </section>

      {/* ORDER: she sits on your order card */}
      <section ref={oRef} className="gorder">
        <div className="otext">
          <span className="kick">your order page</span>
          <Split className="sh2" text={'i sit on\nyour order'} />
          <p>she lives on your order page and reacts to every step. the bot dms you too.</p>
        </div>
        <div className="ocard glass">
          <MascotSlot id="cg-order" w={260} h={300} shot="bust" className="gom" />
          <span className="kick">photo set · #0043</span>
          <div className="obar">{STATUS.map((s, k) => <button key={s} className={k === st ? 'on' : k < st ? 'done' : ''} onClick={() => pick(k)}>{s}</button>)}</div>
          <div className="msg her">first draft is up! tell me what you think ♡</div>
          <div className="reply">reply here or straight in discord</div>
          <div className="pay"><span>€35</span><span>50% paid</span></div>
        </div>
      </section>

      {/* REVIEWS: bubbles she reads out */}
      <section ref={rRef} className="greviews" id="reviews">
        <span className="kick">what people said</span>
        <div className="bubbles">
          {REVIEWS.map((r, k) => (
            <div key={k} className={`rb ${k < shown ? 'in' : ''}`} style={{ '--k': k } as React.CSSProperties}>
              <b>★★★★★</b><p>{r}</p><small>@[client] · {TYPES[k % 3].name}</small>
            </div>
          ))}
        </div>
        <MascotSlot id="cg-rev" w={280} h={520} shot="full" className="grm" />
      </section>

      <section className="gfaq" id="faq">
        <div><span className="kick">faq</span>{FAQ.map((q) => <details key={q}><summary>{q}</summary><p>[ANSWER]</p></details>)}</div>
        <div className="glass tos"><span className="kick">the fine print</span><p>{TOS}</p></div>
      </section>
    </Shell>
  )
}
