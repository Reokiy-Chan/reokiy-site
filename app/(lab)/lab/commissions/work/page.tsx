'use client'
import { useEffect, useRef, useState } from 'react'
import MascotSlot from '../../../../(site)/components/MascotSlot'
import { Shell, Split, usePin, useSeen, setPose, say, TYPES, ADDONS, STEPS, FAQ, TOS, type Pose } from '../kit'
import './work.css'

const PICS = [1, 2, 3, 4, 5, 6, 7].map((n) => `/images/journey/bg${n}.webp`)
const TYPE_POSE: Pose[] = ['holdCup', 'magnifier', 'paperPlane']
const TYPE_LINE = ['photos? my favourite', 'edits, let’s fix it', 'action ♡']
const STATUS = ['in line', 'deposit paid', 'in work', 'preview', 'delivered']
const STATUS_POSE: Pose[] = ['dozeCounter', 'countCash', 'readTag', 'blush', 'openCapsule']
const STATUS_LINE = ['soon ♡', 'paid, thank you!', 'working…', 'take a look?', 'enjoy ♡']
const REVIEWS = ['[REVIEW TEXT FROM A REAL CLIENT]', '[REVIEW TEXT]', '[REVIEW TEXT FROM A REAL CLIENT]', '[REVIEW TEXT]', '[REVIEW TEXT FROM A REAL CLIENT]']

export default function Work() {
  // hero: the wall parts and she steps through
  const [open, setOpen] = useState(false)
  const [heroRef] = useSeen<HTMLElement>()
  useEffect(() => {
    const a = setTimeout(() => { setOpen(true); setPose('rideIn') }, 900)
    const b = setTimeout(() => { setPose('waveHero'); say('hi! this is all mine ♡') }, 2200)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [])

  // stripes: one slot that walks to the stripe you hover
  const [hot, setHot] = useState(1)
  const [sRef] = useSeen<HTMLElement>(() => setPose('idle'))
  const hover = (k: number) => { if (k === hot) return; setHot(k); setPose(TYPE_POSE[k]); say(TYPE_LINE[k]) }

  // the walk: a horizontal pinned timeline, she walks while the road moves
  const [walkRef, p] = usePin<HTMLElement>()
  const step = Math.min(5, Math.floor(p * 6))
  const last = useRef(-1)
  const moving = useRef(0)
  useEffect(() => {
    if (p <= 0 || p >= 1) return
    clearTimeout(moving.current)
    setPose('runSkid')
    moving.current = window.setTimeout(() => setPose('idle'), 220)
    if (step !== last.current) { last.current = step; say(STEPS[step].t) }
  }, [p, step])

  // order panel
  const [st, setSt] = useState(3)
  const [oRef] = useSeen<HTMLElement>(() => { setPose(STATUS_POSE[st]); say(STATUS_LINE[st]) })
  const pick = (k: number) => { setSt(k); setPose(STATUS_POSE[k]); say(STATUS_LINE[k]) }

  return (
    <Shell name="work">
      {/* HERO: a living wall of past commissions that opens for her */}
      <section ref={heroRef} className={`whero ${open ? 'open' : ''}`}>
        <div className="wall">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => (
            <span key={k} className={`tile t${k}`} style={{ backgroundImage: `url(${PICS[k % 7]})`, animationDelay: `${-k * 3}s` }} />
          ))}
        </div>
        <div className="wtint" />
        <MascotSlot id="cw-hero" w={380} h={680} shot="full" className="whm" />
        <div className="wpanel glass">
          <span className="kick">commissions · [N] delivered</span>
          <Split as="h1" className="sh2" text={'made\nby me'} />
          <p>photos, edits and videos from vrchat. this wall is real work for real people. yours is next ♡</p>
          <div className="row"><a className="btnp" href="#order">request a slot</a><span className="chip"><i className="live" /> 3 in line · ~2 weeks</span></div>
        </div>
      </section>

      {/* STRIPES: each type is a full-height stripe that widens */}
      <section ref={sRef} className="wstripes" id="order">
        {TYPES.map((t, k) => (
          <a key={t.key} href={`#${t.key}`} className={`stripe ${hot === k ? 'hot' : ''}`} onMouseEnter={() => hover(k)} onFocus={() => hover(k)} style={{ backgroundImage: `url(${PICS[k + 3]})` }}>
            <span className="sv">{t.name}</span>
            <span className="sinfo">
              <b>{t.name}</b>
              <em>{t.price}</em>
              <small>{t.blurb} · {t.time}</small>
              <small className="how">{t.how}</small>
              <span className="go">choose →</span>
            </span>
          </a>
        ))}
        <MascotSlot id="cw-stripes" w={300} h={560} shot="full" className="wsm" style={{ left: `${[16, 50, 84][hot]}%` }} />
        <div className="waddons">{ADDONS.map((a) => <span key={a} className="pill glass">{a}</span>)}</div>
      </section>

      {/* THE WALK: process as a road she walks along */}
      <section ref={walkRef} className="wwalk" id="how">
        <div className="stick">
          <span className="kick wk">how it works</span>
          <div className="road" style={{ transform: `translateX(${-p * 500}vw)` }}>
            {STEPS.map((s, k) => (
              <div key={s.k} className={`milestone ${k === step ? 'on' : ''}`}>
                <b>{String(k + 1).padStart(2, '0')}</b>
                <h3>{s.t}</h3>
                <p>{s.d}</p>
              </div>
            ))}
          </div>
          <div className="ground" style={{ backgroundPositionX: `${-p * 4000}px` }} />
          <MascotSlot id="cw-walk" w={300} h={560} shot="full" className="wwm" />
        </div>
      </section>

      {/* ORDER: a glass panel over your own references */}
      <section ref={oRef} className="worder">
        <div className="refs">{[2, 5, 6, 1].map((k) => <span key={k} style={{ backgroundImage: `url(${PICS[k]})` }} />)}</div>
        <div className="opanel glass">
          <span className="kick">your order · photo set · #0043</span>
          <h2 className="oh">{STATUS[st]}</h2>
          <div className="obar">{STATUS.map((s, k) => <button key={s} className={k === st ? 'on' : k < st ? 'done' : ''} onClick={() => pick(k)}>{s}</button>)}</div>
          <div className="msg her">first draft is up! tell me what you think ♡</div>
          <div className="reply">reply here or straight in discord</div>
          <div className="pay"><span>€35</span><span>50% paid</span></div>
        </div>
        <MascotSlot id="cw-order" w={280} h={520} shot="full" className="wom" />
      </section>

      {/* REVIEWS: two rows that drift, like the stats wall */}
      <section className="wreviews" id="reviews">
        <span className="kick">what people said</span>
        {[0, 1].map((row) => (
          <div key={row} className={`drift r${row}`}>
            {[...REVIEWS, ...REVIEWS].map((r, k) => <span key={k} className="q glass"><b>★★★★★</b>{r}<small>@[client]</small></span>)}
          </div>
        ))}
      </section>

      <section className="wfaq" id="faq">
        <div><span className="kick">faq</span>{FAQ.map((q) => <details key={q}><summary>{q}</summary><p>[ANSWER]</p></details>)}</div>
        <div className="glass tos"><span className="kick">the fine print</span><p>{TOS}</p></div>
      </section>
    </Shell>
  )
}
