'use client'
// The TOS page: one long read from the owner's markdown (terms, then the model license), with a binder index that follows you.
// The license is a section with its own anchor (#license); the send step's terms link comes here with ?from=order.
//
// The commission terms unlock after ten seconds of visible reading time.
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

const READ_SECONDS = 10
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
  const [seconds, setSeconds] = useState(READ_SECONDS)
  const done = seconds === 0
  const art = useRef<HTMLElement>(null)
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const hs = [...(art.current?.querySelectorAll<HTMLElement>(':scope > section') ?? [])]
    if (!hs.length) return
    let elapsed = termsRead() ? READ_SECONDS * 1000 : 0
    let last = performance.now()
    const tick = () => {
      const now = performance.now()
      if (document.visibilityState === 'visible') elapsed += Math.min(now - last, 500)
      last = now
      setSeconds(Math.max(0, READ_SECONDS - Math.floor(elapsed / 1000)))
      const vh = innerHeight
      let cur = 0
      hs.forEach((h, i) => { if (h.getBoundingClientRect().top < vh * 0.38) cur = i })
      if (scrollY + vh >= document.documentElement.scrollHeight - 4) cur = hs.length - 1
      setOn(cur)
    }
    const id = setInterval(tick, TICK)
    tick()
    return () => clearInterval(id)
  }, [secs])

  useEffect(() => { if (done) markTermsRead() }, [done])

  useEffect(() => {
    if (!embed) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') parent.postMessage('ck:terms-close', location.origin)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [embed])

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
              <div className="terms-clock" aria-live="polite">
                {done ? <span>you can accept the terms now ♡</span> : <span>accept in {seconds}s</span>}
                {done && embed && <button className="btnp" onClick={() => parent.postMessage('ck:terms-close', location.origin)}>back to your order →</button>}
              </div>
              <div className="list">
              <span className="tab" aria-hidden="true" style={tab ? { transform: `translate(${tab.x}px,${tab.y}px)`, width: tab.w, height: tab.h } : { opacity: 0 }} />
              <ol ref={ol}>
                {secs.map((s, i) => (
                  <li key={s.id} className={on === i ? 'on' : ''} style={{ '--i': i } as CSSProperties}>
                    <a href={`#${s.id}`} aria-current={on === i ? 'location' : undefined}>
                      <i>{n2(i)}</i>
                      <span>{s.title}</span>
                    </a>
                  </li>
                ))}
              </ol>
              </div>

            </nav>

            <article ref={art} className="md">
              {secs.map((s, i) => (
                <section key={s.id} id={s.id} className={`${s.lic ? 'lic' : ''} ${on === i ? 'on' : ''}`} style={{ '--i': Math.min(i, 6) } as CSSProperties}>
                  <h2><a href={`#${s.id}`} aria-label={`link to ${s.title}`}>{n2(i)}</a>{s.title}</h2>
                  {s.body}
                </section>
              ))}

              <div ref={end} className="tend" aria-live="polite">
                <div className="ttext">
                  <span className="kick">{done ? 'ready to accept' : 'the end'}</span>
                  <h3>{done ? 'you’re all set.' : 'that’s all of it.'}</h3>
                  <p>{done
                    ? 'you can now accept the commission terms. see you in the queue ♡'
                    : 'you can accept after the 10-second timer finishes.'}</p>
                  {done && (embed
                    ? <button className="btnp go" onClick={() => parent.postMessage('ck:terms-close', location.origin)}>back to your order ♡</button>
                    : fromOrder
                    ? <a className="btnp go" href="/c?order">back to your order →</a>
                    : <a className="ghost go" href="/c#order">pick something to order →</a>)}
                </div>
                <div className="slot" aria-hidden="true">
                  <div className={`stamp ${done ? 'in' : ''}`}>ready to<br />accept</div>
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
