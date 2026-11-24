'use client'
import { Fragment, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { BELL_CAPTIONS, COMM_IDLE_CAPTION, COMMISSION_TIERS, SIGN_CAPTIONS, TAG_CAPTIONS } from '../content/commissions'
import { backend, type ShopStatus } from '../lib/backend'
import { anim, reducedMotion, wait } from '../lib/motion'
import { useArrival } from '../lib/useArrival'
import CommissionPopup from './CommissionPopup'
import MascotSlot from './MascotSlot'
import '../styles/sections/commissions.css'

/** Mockup values, shown until (or if) the backend answers. */
const DEFAULT_STATUS: ShopStatus = { open: true, slotsTotal: 5, slotsLeft: 2, working: 3, queued: 4 }

const onKey = (fn: () => void) => (e: KeyboardEvent) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    fn()
  }
}

export default function Commissions() {
  const root = useRef<HTMLElement>(null)
  const head = useRef<HTMLHeadingElement>(null)
  const rcpt = useRef<HTMLDivElement>(null)
  const bell = useRef<HTMLDivElement>(null)
  const cmBody = useRef<HTMLDivElement>(null)
  const reprint = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const rings = useRef(0)
  const bellBusy = useRef(false)
  const alive = useRef(true)
  const slotEl = useRef<HTMLElement>(null)
  useArrival('commissions', slotEl)

  const [split, setSplit] = useState(false)
  const [status, setStatus] = useState<ShopStatus>(DEFAULT_STATUS)
  const [closed, setClosed] = useState(false)
  const [queued, setQueued] = useState(DEFAULT_STATUS.queued)
  const [sel, setSel] = useState<number | null>(null)
  const [cap, setCap] = useState(COMM_IDLE_CAPTION)
  const [popOpen, setPopOpen] = useState(false)
  const [origin, setOrigin] = useState<HTMLElement | null>(null)
  const [popTier, setPopTier] = useState<number | null>(null)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      clearTimeout(reprint.current)
    }
  }, [])

  useEffect(() => {
    let live = true
    backend
      .getShopStatus()
      .then((s) => {
        if (!live) return
        setStatus(s)
        setClosed(!s.open)
        setQueued(s.queued)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [])

  useEffect(() => {
    const el = head.current
    if (!el) return
    const io = new IntersectionObserver((es) => es.forEach((x) => x.isIntersecting && setSplit(true)), { threshold: 0.3 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // The receipt prints itself when the shop comes into view.
  useEffect(() => {
    // desktop: the section is one screen tall; on small screens it is taller than the viewport, so watch the register instead
    const small = matchMedia('(max-width:767px)').matches
    const el = small ? rcpt.current?.parentElement : root.current
    if (!el) return
    const io = new IntersectionObserver((es) => es[0].isIntersecting && rcpt.current?.classList.add('on'), { threshold: small ? 0.3 : 0.45 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // .sel is toggled on the DOM so it never clobbers the swing class.
  useEffect(() => {
    root.current?.querySelectorAll('.ptag').forEach((t, i) => t.classList.toggle('sel', i === sel))
  }, [sel])

  const flip = () => {
    setCap(closed ? SIGN_CAPTIONS.open : SIGN_CAPTIONS.closed)
    setClosed(!closed)
  }

  const hoverTag = (i: number) => (e: MouseEvent<HTMLElement>) => {
    const t = e.currentTarget
    if (!reducedMotion()) {
      t.classList.remove('sw')
      void t.offsetWidth
      t.classList.add('sw')
    }
    setCap(TAG_CAPTIONS[i])
  }

  const pickTag = (i: number) => {
    setSel(i)
    const rc = rcpt.current
    if (!rc) return
    clearTimeout(reprint.current)
    const show = () => {
      void rc.offsetWidth
      rc.classList.add('on')
    }
    if (reducedMotion()) {
      show()
      return
    }
    rc.style.transition = 'none'
    rc.classList.remove('on')
    void rc.offsetWidth
    rc.style.transition = ''
    reprint.current = setTimeout(show, 350)
  }

  const openPop = (e: MouseEvent<HTMLElement>) => {
    e.preventDefault()
    setOrigin(e.currentTarget)
    setPopTier(sel)
    setPopOpen(true)
  }

  const ring = async () => {
    const b = bell.current
    if (!b || bellBusy.current) return
    b.classList.remove('ding')
    void b.offsetWidth
    b.classList.add('ding')
    // The gag needs the mascot: not on small screens, not with reduced motion.
    if (reducedMotion() || !matchMedia('(min-width:768px)').matches) return
    rings.current++
    if (rings.current < 5) {
      setCap(BELL_CAPTIONS[rings.current - 1])
      return
    }
    bellBusy.current = true
    setCap('Grabs the bell. YEETS it into the ceiling.')
    b.classList.add('gone')
    await wait(900)
    if (!alive.current) return
    b.classList.add('stuck')
    setCap('Smiles sweetly. "How can I help you?"')
    await wait(4200)
    if (!alive.current) return
    setCap('…the bell comes loose.')
    b.classList.remove('gone', 'stuck')
    await anim(b, [{ transform: 'translate(-20vw,-80vh) rotate(170deg)' }, { transform: 'translate(-20vw,-30vh) rotate(380deg)' }], {
      duration: 600,
      easing: 'cubic-bezier(.5,0,.9,.5)',
      fill: 'none',
    })
    if (!alive.current) return
    cmBody.current?.animate([{ transform: 'none' }, { transform: 'scale(1.25,.6)' }, { transform: 'scale(.9,1.1)' }, { transform: 'none' }], {
      duration: 700,
      easing: 'cubic-bezier(.34,1.56,.64,1)',
    })
    setCap('BONK. Right on her head. Stars. Lesson learned.')
    rings.current = 0
    bellBusy.current = false
  }

  const tier = sel == null ? null : COMMISSION_TIERS[sel]
  const filled = Math.max(0, Math.min(status.slotsTotal, status.slotsTotal - status.slotsLeft))
  const dots = (n: number) => Array.from({ length: status.slotsTotal }, (_, k) => <i key={k} className={k < n ? 'f' : undefined} />)

  return (
    <section id="commissions" ref={root}>
      <div className="head">
        <span className="kick">the shop is</span>
        <h2 className={split ? 'sh2 split in' : 'sh2 split'} ref={head} aria-label="commissions">
          {[...'commissions'].map((ch, i) => (
            <span className="ch" key={i} aria-hidden="true">
              <i style={{ transitionDelay: `${i * 45}ms` }}>{ch}</i>
            </span>
          ))}
        </h2>
        <p>Photos, videos and avatar work, made to order. Pick a tag, read the receipt, ring the bell (gently).</p>
      </div>
      <div
        className={closed ? 'sign closed' : 'sign'}
        id="sign"
        title="click to flip"
        role="button"
        tabIndex={0}
        aria-pressed={closed}
        onClick={flip}
        onKeyDown={onKey(flip)}
      >
        <div className="card">
          <div className="face">
            <b>OPEN</b>
            <span className="slots">{dots(filled)}</span>
            <small>{status.slotsLeft} of {status.slotsTotal} slots left</small>
          </div>
          <div className="face bk">
            <b>CLOSED</b>
            <span className="slots">{dots(status.slotsTotal)}</span>
            <small>back next month ♡</small>
          </div>
        </div>
      </div>
      <div className="rail" />
      <div className="tags" id="tags">
        {COMMISSION_TIERS.map((t, i) => (
          <div
            key={t.name}
            className="ptag"
            data-t={i}
            role="button"
            tabIndex={0}
            onMouseEnter={hoverTag(i)}
            onClick={() => pickTag(i)}
            onKeyDown={onKey(() => pickTag(i))}
          >
            <span className="str" />
            <div className="bx">
              <h4 aria-level={3}>{t.name}</h4>
              <div className="pr">
                €{t.price} <small>from</small>
              </div>
              <p>{t.blurb}</p>
            </div>
          </div>
        ))}
      </div>
      <MascotSlot id="shm" slotRef={slotEl} w={240} h={250} shot="bust" label={<>3D mascot<br />shopkeeper</>} caption={cap} bodyRef={cmBody} />
      <div className="counter" />
      <div className="bell" id="bell" ref={bell} title="ring me" role="button" tabIndex={0} aria-label="Ring the bell" onClick={ring} onKeyDown={onKey(ring)}>
        <svg viewBox="0 0 70 56" aria-hidden="true">
          <rect x="31" y="2" width="8" height="8" rx="3" />
          <path d="M8 46a27 27 0 0 1 54 0z" />
          <rect x="2" y="46" width="66" height="8" rx="4" />
        </svg>
      </div>
      <div className="reg">
        <div className="receipt" id="rcpt" ref={rcpt}>
          {tier ? (
            <>
              RECEIPT #0042
              <hr />
              <b>1 × {tier.name.toUpperCase()}</b> ...... €{tier.price}+<br />
              {tier.includes.map((x) => (
                <Fragment key={x}>· {x}<br /></Fragment>
              ))}
              <hr />
              50% up front · 18+ only<br />
              TURNAROUND ....... 1–3 wks
              <a className="go" href="#" onClick={openPop}>request this →</a>
            </>
          ) : (
            <>
              RECEIPT #0042
              <hr />
              1 · you ask (Discord DM)<br />
              2 · I plan it, you approve<br />
              3 · WIP updates, 1 revision<br />
              4 · delivered ♡
              <hr />
              50% up front · 18+ only<br />
              no reselling · credit me
              <hr />
              TURNAROUND ....... 1–3 wks
              <a className="go" href="#" onClick={openPop}>request a slot →</a>
            </>
          )}
        </div>
        <span className="slot" />
        <div className="box">
          <span><b id="qw">{status.working}</b><small>working on</small></span>
          <span><b id="qq">{queued}</b><small>in queue</small></span>
          <span><b>{status.slotsLeft}</b><small>slots left</small></span>
        </div>
      </div>
      <CommissionPopup
        open={popOpen}
        onClose={() => setPopOpen(false)}
        origin={origin}
        tier={popTier}
        shopClosed={closed}
        slotsLeft={status.slotsLeft}
        slotsTotal={status.slotsTotal}
        onSubmitted={() => {
          setQueued((q) => q + 1)
          setCap('KA-CHUNK. Staples your request to the queue. Proud.')
        }}
      />
    </section>
  )
}
