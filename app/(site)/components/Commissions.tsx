'use client'
import { Fragment, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { BELL_CAPTIONS, COMM_IDLE_CAPTION, COMMISSION_TIERS, SIGN_CAPTIONS, TAG_CAPTIONS } from '../content/commissions'
import { backend, type ShopStatus } from '../lib/backend'
import { ORDER_STEPS } from '../../lib/commissions/steps'
import { discountedPrice } from '../../lib/commissions/promos'
import { useLivePrices } from '../../lib/commissions/useLivePrices'
import { commissionsUrl, useCommissionsUrl } from '../lib/commissionsUrl'
import { anim, reducedMotion, wait } from '../lib/motion'
import { useArrival } from '../lib/useArrival'
import { hush, say } from '../mascot/bubble'
import { getPose, setPose } from '../mascot/director'
import { gagPose } from '../mascot/flags'
import { isHolder, mascotOn, onMascotOn } from '../mascot/presence'
import { markTrip } from '../mascot/trip'
import { pickVariant } from '../mascot/variant'
import MascotSlot from './MascotSlot'
import '../styles/sections/commissions.css'

/** Until the backend answers the counter shows dots, never made-up figures. */
const NO_STATUS: ShopStatus = { open: true, slotsTotal: 0, slotsLeft: 0, working: 0, queued: 0 }

const TAG_LINES = ['ooh, a photo set ♡', 'wrench time', 'lights, camera…']
const KINDS = ['photo', 'edit', 'video']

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
  const { here, cancel } = useArrival('commissions', slotEl, { exitTo: 'right' })
  const [v, setV] = useState<number | null>(null)
  const [on, setOn] = useState(false)
  const first = useRef(true)
  const acting = useRef(0)
  const tagRun = useRef(0)

  const [split, setSplit] = useState(false)
  const [status, setStatus] = useState<ShopStatus>(NO_STATUS)
  const [closed, setClosed] = useState(false)
  const [sel, setSel] = useState<number | null>(null)
  const [cap, setCap] = useState(COMM_IDLE_CAPTION)

  useEffect(() => {
    setV(pickVariant('comm', 3))
    setOn(mascotOn())
    return onMascotOn(setOn)
  }, [])

  // When she leaves mid-act: drop the pose and the bubble.
  useEffect(() => {
    if (!cancel) return
    first.current = true
    slotEl.current?.removeAttribute('data-down')
    const stop = () => {
      acting.current++
      if (!isHolder('commissions')) return
      setPose('idle')
      hush()
    }
    cancel.addEventListener('abort', stop)
    return () => cancel.removeEventListener('abort', stop)
  }, [cancel])

  // Variant 2: she counts the cash until the first tag is picked.
  useEffect(() => {
    if (!here || !cancel || v !== 2 || !mascotOn() || reducedMotion()) return
    const sig = cancel
    const t = setTimeout(() => {
      if (!sig.aborted && first.current) gagPose('commissions:count', 'countCash')
    }, 1700)
    return () => clearTimeout(t)
  }, [here, cancel, v])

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

  const acts = () => here && !!cancel && mascotOn() && !reducedMotion() && matchMedia('(min-width:768px)').matches

  const flip = () => {
    setCap(closed ? SIGN_CAPTIONS.open : SIGN_CAPTIONS.closed)
    setClosed(!closed)
    if (acts()) {
      acting.current++
      const sig = cancel
      const my = acting.current
      if (!closed) wait(450).then(() => !sig?.aborted && alive.current && acting.current === my && gagPose('commissions:sign', 'dozeCounter'))
      else setPose('idle')
    }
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

  /** The shopkeeper act for a tag click: resolves false if she left meanwhile. */
  const tagAct = async (i: number, tag: HTMLElement | null, sig: AbortSignal): Promise<boolean> => {
    const my = ++acting.current
    const ok = () => !sig.aborted && alive.current && acting.current === my
    const el = slotEl.current
    if (first.current) {
      first.current = false
      if (v === 1 && el && !el.hasAttribute('data-down')) {
        gagPose('commissions:tag', 'ladderDown')
        const a = el.getBoundingClientRect()
        el.setAttribute('data-down', '')
        const b = el.getBoundingClientRect()
        el.animate([{ translate: `0 ${a.top - b.top}px` }, { translate: '0 0' }], { duration: 900, easing: 'cubic-bezier(.4,0,.2,1)' })
        await wait(900)
        if (!ok()) return false
      } else if (v === 2) {
        gagPose('commissions:tag', 'slamDrawer')
        await wait(550)
        if (!ok()) return false
      }
    }
    gagPose('commissions:tag', 'takeTag')
    say(TAG_LINES[i])
    const c = document.querySelector<HTMLElement>('#commissions .counter')?.getBoundingClientRect()
    const s = el?.getBoundingClientRect()
    if (tag && c && s) {
      const t = tag.getBoundingClientRect()
      const dx = s.left + s.width / 2 - (t.left + t.width / 2)
      const dy = c.top - 40 - (t.top + t.height / 2)
      await tag.animate([{ transform: 'none' }, { transform: `translate(${dx}px,${dy}px) scale(.7)` }, { transform: 'none' }], { duration: 500, easing: 'cubic-bezier(.4,0,.2,1)' }).finished.catch(() => {})
    } else await wait(500)
    if (!ok()) return false
    gagPose('commissions:tag', 'readTag')
    return true
  }

  const pickTag = (i: number, tag?: HTMLElement) => {
    setSel(i)
    const rc = rcpt.current
    if (!rc) return
    clearTimeout(reprint.current)
    if (cancel && acts()) {
      rc.style.transition = 'none'
      rc.classList.remove('on')
      void rc.offsetWidth
      rc.style.transition = ''
      const mine = ++tagRun.current
      tagAct(i, tag ?? null, cancel).then((go) => {
        if (!alive.current) return
        // cancelled because she left (not because another tag was picked): print the receipt anyway and drop the pose
        if (go || tagRun.current === mine) rc.classList.add('on')
        if (!go && tagRun.current === mine && isHolder('commissions')) {
          const p = getPose()
          if (p === 'takeTag' || p === 'readTag') setPose('idle')
        }
      })
      return
    }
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

  /** "request a slot" / "request this": the commissions site opens in a new tab right in the click (a later window.open is blocked), then she hands over the ticket */
  const openShop = (e: MouseEvent<HTMLElement>) => {
    e.preventDefault()
    window.open(`${commissionsUrl()}/${sel == null ? '' : `?type=${KINDS[sel]}`}`, '_blank')
    markTrip({ commissioned: sel == null ? 'any' : KINDS[sel] })
    setCap('Tears the ticket off the pad and hands it over. "Off you go ♡"')
    if (acts()) {
      acting.current++
      gagPose('commissions:send', 'staple')
      const sig = cancel
      const my = acting.current
      wait(1400).then(() => !sig?.aborted && alive.current && acting.current === my && setPose('idle'))
    }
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
    // each ring gets under her skin a little more; the fifth is one too many
    const act = (p: Parameters<typeof gagPose>[1]) => { if (acts()) { acting.current++; gagPose('commissions:bell', p) } }
    const squash = (...f: string[]) => { if (acts()) slotEl.current?.animate(f.map((scale) => ({ scale, transformOrigin: '50% 100%' })), { duration: 520, easing: 'ease-out' }) }
    if (rings.current < 5) {
      setCap(BELL_CAPTIONS[rings.current - 1])
      act((['stareTry', 'blush', 'cheekyCover', 'flail'] as const)[rings.current - 1])
      squash('1 1', `${1 + rings.current * 0.03} ${1 - rings.current * 0.04}`, '1 1')
      return
    }
    bellBusy.current = true
    setCap('Grabs the bell. YEETS it into the ceiling.')
    act('paperPlane')
    squash('1 1', '1.12 .84', '.94 1.08', '1 1')
    await wait(260)
    b.classList.add('gone')
    await wait(900)
    if (!alive.current) return
    b.classList.add('stuck')
    // it goes into the ceiling hard enough to shake the shop
    root.current?.querySelector('.counter')?.animate([{ transform: 'none' }, { transform: 'translateY(6px)' }, { transform: 'translateY(-3px)' }, { transform: 'none' }], { duration: 260 })
    setCap('Smiles sweetly. "How can I help you?"')
    act('waveHero')
    await wait(4200)
    if (!alive.current) return
    setCap('…the bell comes loose.')
    b.classList.remove('gone', 'stuck')
    // down onto her head, wherever she stands, and off it back to its place on the counter
    const br = b.getBoundingClientRect(), sr = slotEl.current?.getBoundingClientRect()
    const hx = sr?.width ? sr.left + sr.width / 2 - br.left - br.width / 2 : innerWidth * -0.2, hy = sr?.width ? sr.top + 24 - br.bottom : innerHeight * -0.3
    await anim(b, [{ transform: 'translate(30vw,-80vh) rotate(170deg)' }, { transform: `translate(${hx}px,${hy}px) rotate(360deg)` }], { duration: 600, easing: 'cubic-bezier(.5,0,.9,.5)', fill: 'none' })
    if (!alive.current) return
    void b.animate([{ transform: `translate(${hx}px,${hy}px) rotate(360deg)`, easing: 'cubic-bezier(.2,.7,.5,1)' }, { transform: `translate(${hx / 2}px,${hy - 110}px) rotate(180deg)`, offset: 0.45, easing: 'cubic-bezier(.5,0,.85,.45)' }, { transform: 'none', offset: 0.85 }, { transform: 'scale(1.15,.8)', offset: 0.92 }, { transform: 'none' }], { duration: 900 })
    act('rubHead')
    squash('1 1', '1.24 .7', '.94 1.08', '1 1')
    const mine = acting.current
    wait(2200).then(() => alive.current && acting.current === mine && acts() && setPose('idle'))
    cmBody.current?.animate([{ transform: 'none' }, { transform: 'scale(1.25,.6)' }, { transform: 'scale(.9,1.1)' }, { transform: 'none' }], {
      duration: 700,
      easing: 'cubic-bezier(.34,1.56,.64,1)',
    })
    setCap('BONK. Right on her head. Stars. Lesson learned.')
    rings.current = 0
    bellBusy.current = false
  }

  const livePrices = useLivePrices()
  // the owner's prices win over the copy; the text of each tier stays here
  const tiers = COMMISSION_TIERS.map((t, i) => {
    const lt = livePrices?.types.find((x) => x.key === KINDS[i])
    const price = lt ? lt.baseCents / 100 : t.price
    // a running promotion: the old price stays, struck through, next to the new one
    const d = lt && livePrices ? discountedPrice(livePrices.promos, lt.key, lt.baseCents, Date.now() + (livePrices.offset ?? 0)) : null
    return d ? { ...t, price: d.to / 100, was: d.was / 100 } : { ...t, price, was: undefined as number | undefined }
  })
  const tier = sel == null ? null : tiers[sel]
  const filled = Math.max(0, Math.min(status.slotsTotal, status.slotsTotal - status.slotsLeft))
  const dots = (n: number) => Array.from({ length: status.slotsTotal }, (_, k) => <i key={k} className={k < n ? 'f' : undefined} />)

  return (
    <section id="commissions" ref={root} data-v={v ?? undefined} data-on={on ? '' : undefined}>
      <div className="pin">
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
            <small>{status.slotsTotal ? `${status.slotsLeft} of ${status.slotsTotal} slots left` : '·'}</small>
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
        {tiers.map((t, i) => (
          <div
            key={t.name}
            className="ptag"
            data-t={i}
            role="button"
            tabIndex={0}
            onMouseEnter={hoverTag(i)}
            onClick={(e) => pickTag(i, e.currentTarget)}
            onKeyDown={onKey(() => pickTag(i))}
          >
            <span className="str" />
            <div className="bx">
              <h4 aria-level={3}>{t.name}</h4>
              <div className="pr">
                {t.was !== undefined && <s style={{ opacity: 0.55, fontSize: '.7em', marginRight: 6 }}>€{t.was}</s>}€{t.price} <small>from</small>
              </div>
              <p>{t.blurb}</p>
            </div>
          </div>
        ))}
      </div>
      <MascotSlot id="shm" slotRef={slotEl} w={310} h={320} shot="bust" label={<>3D mascot<br />shopkeeper</>} caption={cap} bodyRef={cmBody} />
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
              <b>1 × {tier.name.toUpperCase()}</b> ...... {tier.was !== undefined && <s>€{tier.was}</s>} €{tier.price}+<br />
              {tier.includes.map((x) => (
                <Fragment key={x}>· {x}<br /></Fragment>
              ))}
              <hr />
              50% up front · 18+ only<br />
              TURNAROUND ....... 1–3 wks
              <a className="go" href="#" onClick={openShop}>request this →</a>
            </>
          ) : (
            <>
              RECEIPT #0042
              <hr />
              {ORDER_STEPS.map((x, k) => (
                <Fragment key={x.t}>{k + 1} · {x.t}<br /></Fragment>
              ))}
              <hr />
              50% up front · 18+ only<br />
              no reselling · credit me
              <hr />
              TURNAROUND ....... 1–3 wks
              <a className="go" href="#" onClick={openShop}>request a slot →</a>
            </>
          )}
        </div>
        <span className="slot" />
        <div className="box">
          <span><b id="qw">{status.slotsTotal ? status.working : '·'}</b><small>working on</small></span>
          <span><b id="qq">{status.slotsTotal ? status.queued : '·'}</b><small>in queue</small></span>
          <span><b>{status.slotsTotal ? status.slotsLeft : '·'}</b><small>slots left</small></span>
        </div>
      </div>
      </div>
    </section>
  )
}
