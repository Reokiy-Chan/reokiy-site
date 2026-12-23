'use client'
// The TOS page: one long read from the owner's markdown (terms, then the model license), with a binder index that follows you.
// The license is a section with its own anchor (#license); the send step's terms link comes here with ?from=order.
//
// "Read" is earned, not assumed: each section needs time on screen in proportion to its words, and the page is only
// done (markTermsRead, which unlocks sending an order) once every section got its time AND the end card was reached.
// A one-line terms text still needs a few real seconds; jumping to #license gives the skipped sections nothing.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import MascotSlot from '../../../(site)/components/MascotSlot'
import { Shell, setPose, say, type Pose } from '../ui/kit'
import { parseMarkdown, slug } from '../../../lib/commissions/markdown'
import { markTermsRead, termsRead } from '../ui/terms'
import './tos.css'

// One mascot beat per section she knows by name: she reads along with you. The owner's own headings get none.
const BEATS: Record<string, [Pose, string]> = {
  terms: ['readTag', 'the boring part ♡'],
  'who-can-order': ['readTag', 'the boring part ♡'],
  paying: ['countCash', 'half now, half later'],
  changes: ['staple', 'two rounds, on me'],
  delivery: ['leanSign', 'save your files!'],
  'cancelling-and-refunds': ['readTag', 'fair is fair'],
  'what-i-wont-make': ['dozeCounter', 'nope. not that.'],
  license: ['staple', 'this one matters'],
  privacy: ['leanSign', 'you read it all?? ♡'],
}
const DONE_BEAT: [Pose, string] = ['leanSign', 'all read ♡ thank you']

const WPS = 5            // words per second: a quick but real read
const MIN_MS = 1800      // even a one-liner needs this long on screen
const MAX_MS = 14000     // a wall of text never asks for more than this
const PAGE_MS = 5000     // and the page as a whole, however short
const TICK = 200

const n2 = (i: number) => String(i + 1).padStart(2, '0')

export default function Tos({ tos, license, fromOrder, embed = false }: { tos: string; license: string; fromOrder: boolean; embed?: boolean }) {
  const secs = useMemo(() => {
    const t = parseMarkdown(tos, 'terms').map((s) => ({ ...s, lic: false, id: '' }))
    const l = parseMarkdown(license, 'license').map((s, i) => ({ ...s, lic: i === 0, id: i === 0 ? 'license' : '' }))
    const used = new Set(l.length ? ['license'] : [])
    // the license owns #license; a terms heading that reads the same gets a number, and so does any repeat
    return [...t, ...l].map((s) => {
      if (s.id) return s
      const base = slug(s.title) || 'section'
      let id = base, n = 2
      while (used.has(id)) id = `${base}-${n++}`
      used.add(id)
      return { ...s, id }
    })
  }, [tos, license])
  const total = secs.length

  const [on, setOn] = useState(0)
  const [prog, setProg] = useState<number[]>(() => secs.map(() => 0))   // 0..1 per section, in 5% steps
  const [done, setDone] = useState(false)
  const [before, setBefore] = useState(false)                           // already read on this device (last 30 days)
  const art = useRef<HTMLElement>(null)
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => { setBefore(termsRead()) }, [])

  // reading: a ticking clock that credits whichever sections sit in the reading band, while the tab is visible
  useEffect(() => {
    const hs = [...(art.current?.querySelectorAll<HTMLElement>(':scope > section') ?? [])]
    if (!hs.length) return
    const need = hs.map((h) => Math.min(MAX_MS, Math.max(MIN_MS, ((h.textContent ?? '').trim().split(/\s+/).length / WPS) * 1000)))
    const dwell = hs.map(() => 0)
    const t0 = performance.now()
    let endSeen = false, last = performance.now(), finished = false, shown = ''

    const tick = () => {
      const now = performance.now(), dt = Math.min(now - last, 500)
      last = now
      if (document.visibilityState !== 'visible' || finished) return
      const vh = innerHeight, top = vh * 0.12, bot = vh * 0.9
      const rects = hs.map((h) => h.getBoundingClientRect())
      rects.forEach((r, i) => {
        const vis = Math.max(0, Math.min(r.bottom, bot) - Math.max(r.top, top))
        if (vis >= Math.min(r.height * 0.6, (bot - top) * 0.45)) dwell[i] = Math.min(need[i], dwell[i] + dt)
      })
      // active: the last heading above the reading line; at the very bottom, the last one
      const atBottom = scrollY + vh >= document.documentElement.scrollHeight - 4
      let cur = 0
      rects.forEach((r, i) => { if (r.top < vh * 0.38) cur = i })
      if (atBottom) cur = hs.length - 1
      setOn(cur)
      const e = end.current?.getBoundingClientRect()
      // the end card counts once it was brought up into the upper part of the screen, whole: that takes a real scroll
      if (e && e.top < vh * 0.6 && e.bottom <= vh) endSeen = true
      const p = dwell.map((d, i) => Math.floor((d / need[i]) * 20) / 20)
      const key = p.join()
      if (key !== shown) { shown = key; setProg(p) }
      if (endSeen && dwell.every((d, i) => d >= need[i]) && now - t0 >= PAGE_MS) { finished = true; setDone(true) }
    }
    const id = setInterval(tick, TICK)
    tick()
    return () => clearInterval(id)
  }, [secs])

  useEffect(() => { if (done) markTermsRead() }, [done])

  // the floating way back only shows while the end card (which has its own) is out of view
  const [endIn, setEndIn] = useState(false)
  useEffect(() => {
    const el = end.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setEndIn(e.isIntersecting), { threshold: 0.4 })
    io.observe(el)
    return () => io.disconnect()
  }, [total])

  // arriving on /c/tos#license (or any anchor): the sections are client rendered, so scroll once they exist
  useEffect(() => {
    const id = decodeURIComponent(location.hash.slice(1))
    if (id) requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }))
  }, [])

  const onId = secs[on]?.id ?? ''
  useEffect(() => { const b = done ? DONE_BEAT : BEATS[onId]; if (b) { setPose(b[0]); say(b[1]) } }, [onId, done])

  // the binder's tab is one piece that glides to the active row, so nothing in the list itself moves
  const ol = useRef<HTMLOListElement>(null)
  const [tab, setTab] = useState<{ y: number; h: number; x: number; w: number } | null>(null)
  useLayoutEffect(() => {
    const place = () => {
      const li = ol.current?.children[on] as HTMLElement | undefined
      if (li) setTab({ y: li.offsetTop, h: li.offsetHeight, x: li.offsetLeft, w: li.offsetWidth })
    }
    place()
    addEventListener('resize', place)
    return () => removeEventListener('resize', place)
  }, [on, total])
  // on phones the binder is a horizontal strip: keep the active tab in view
  useEffect(() => {
    const o = ol.current, li = o?.children[on] as HTMLElement | undefined
    if (o && li && o.scrollWidth > o.clientWidth) o.scrollTo({ left: li.offsetLeft - 16, behavior: 'smooth' })
  }, [on])

  const avg = total ? prog.reduce((a, b) => a + b, 0) / total : 0
  const pct = done ? 100 : Math.min(99, Math.round(avg * 100))
  const left = secs.filter((_, i) => (prog[i] ?? 0) < 1).length

  const page = (
    <>
      <div className={`tpage ${total ? '' : 'empty'} ${done ? 'done' : ''}`}>
        <header className="thead">
          <span className="kick">the small print, made big</span>
          <h1 className="sh2">the rules</h1>
          <p>please read the commission rules, asset permissions and usage terms before placing your order.</p>
        </header>

        {total === 0 ? (
          <article className="md"><section className="on"><p>the terms aren&apos;t written yet. ask me in the order chat and i&apos;ll tell you how it works ♡</p></section></article>
        ) : (
          <>
            <nav className="binder" aria-label="sections">
              <div className="list">
              <span className="tab" aria-hidden="true" style={tab ? { transform: `translate(${tab.x}px,${tab.y}px)`, width: tab.w, height: tab.h } : { opacity: 0 }} />
              <ol ref={ol}>
                {secs.map((s, i) => (
                  <li key={s.id} className={`${on === i ? 'on' : ''} ${prog[i] >= 1 ? 'read' : ''}`} style={{ '--i': i, '--p': prog[i] ?? 0 } as CSSProperties}>
                    <a href={`#${s.id}`} aria-current={on === i ? 'location' : undefined}>
                      <i>{prog[i] >= 1 ? <svg viewBox="0 0 16 16" aria-label="read"><path d="M3.5 8.5l3 3 6-7" /></svg> : n2(i)}</i>
                      <span>{s.title}</span>
                    </a>
                  </li>
                ))}
              </ol>
              </div>
              <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="read so far">
                <b style={{ transform: `scaleX(${pct / 100})` }} />
              </div>
              <small className="mlabel">{done ? 'all read ♡' : `${pct}% read`}</small>
            </nav>

            <article ref={art} className="md">
              {secs.map((s, i) => (
                <section key={s.id} id={s.id} className={`${s.lic ? 'lic' : ''} ${on === i ? 'on' : ''} ${prog[i] >= 1 ? 'read' : ''}`} style={{ '--i': Math.min(i, 6) } as CSSProperties}>
                  <h2><a href={`#${s.id}`} aria-label={`link to ${s.title}`}>{n2(i)}</a>{s.title}</h2>
                  {s.body}
                </section>
              ))}

              <div ref={end} className="tend" aria-live="polite">
                <div className="ttext">
                  <span className="kick">{done ? 'signed, sealed' : 'the end'}</span>
                  <h3>{done ? 'you’re all set.' : 'that’s all of it.'}</h3>
                  <p>{done
                    ? 'orders are unlocked on this device for 30 days. see you in the queue ♡'
                    : before
                      ? 'you’ve read these before. a quick look again and the stamp lands.'
                      : left === 0 ? 'scroll this card up to sign it off. the stamp lands right here.'
                      : left > 1 ? `take a moment with each part. ${left} still to go, the stamp lands when they’re done.` : 'take a moment with it. the stamp lands when you’re done.'}</p>
                  {done && (embed
                    ? <button className="btnp go" onClick={() => parent.postMessage('ck:terms-close', location.origin)}>back to your order ♡</button>
                    : fromOrder
                    ? <a className="btnp go" href="/c?order">back to your order →</a>
                    : <a className="ghost go" href="/c#order">pick something to order →</a>)}
                </div>
                <div className="slot" aria-hidden="true">
                  <div className={`stamp ${done ? 'in' : ''}`}>read &amp;<br />understood</div>
                </div>
              </div>
            </article>

            {!embed && <aside className="reader" aria-hidden="true">
              <div className="stick">
                <MascotSlot id="cs-tos" w={240} h={340} shot="full" className="tm" />
                <span className="floor" />
              </div>
            </aside>}
          </>
        )}
      </div>

      {fromOrder && !embed && <a className={`btnp back ${done && !endIn ? 'in' : ''}`} href="/c?order" aria-hidden={!done || endIn} tabIndex={done && !endIn ? 0 : -1}>back to your order →</a>}
    </>
  )
  if (embed) return <div className="ck tembed" data-dir="tos">{page}</div>
  return (
    <Shell name="tos" bar={(flip, light) => (
      <nav className="cknav glass">
        <a className="logo" href="/c">reokiy</a>
        <button className="themebtn" onClick={flip} aria-label="switch theme">
          {light
            ? <svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg>
            : <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>}
        </button>
      </nav>
    )}>
      {page}
    </Shell>
  )
}
