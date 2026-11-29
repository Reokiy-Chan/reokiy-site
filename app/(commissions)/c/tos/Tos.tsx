'use client'
// The TOS page: one long read from the owner's markdown (terms, then the model license), with a binder index that follows you.
// The license is a section with its own anchor (#license); the send step's terms link comes here with ?from=order.
import { useEffect, useMemo, useRef, useState } from 'react'
import MascotSlot from '../../../(site)/components/MascotSlot'
import { Shell, setPose, say, type Pose } from '../ui/kit'
import { parseMarkdown, slug } from '../../../lib/commissions/markdown'
import './tos.css'

// One mascot beat per section she knows by name: she reads along with you. The owner's own headings get none.
const BEATS: Record<string, [Pose, string]> = {
  'who-can-order': ['readTag', 'the boring part ♡'],
  paying: ['countCash', 'half now, half later'],
  changes: ['staple', 'two rounds, on me'],
  delivery: ['leanSign', 'save your files!'],
  'cancelling-and-refunds': ['readTag', 'fair is fair'],
  'what-i-wont-make': ['dozeCounter', 'nope. not that.'],
  license: ['staple', 'this one matters'],
  privacy: ['leanSign', 'you read it all?? ♡'],
}

export default function Tos({ tos, license, fromOrder }: { tos: string; license: string; fromOrder: boolean }) {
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
  const [on, setOn] = useState(secs[0]?.id ?? '')
  const [read, setRead] = useState<Set<string>>(new Set())
  const art = useRef<HTMLElement>(null)

  // the section crossing the reading line is the active one; passing it marks it read
  useEffect(() => {
    const hs = [...(art.current?.querySelectorAll('section') ?? [])]
    // active = the last section whose top passed the reading line (35%);
    // read = its top came up past two thirds of the screen, even if you jumped over it
    let raf = 0
    const mark = () => {
      raf = 0
      const tops = hs.map((h) => h.getBoundingClientRect().top)
      const ids = hs.filter((_, i) => tops[i] < innerHeight * 0.66).map((h) => h.id)
      const cur = hs.filter((_, i) => tops[i] < innerHeight * 0.35).at(-1) ?? hs[0]
      if (cur) setOn(cur.id)
      setRead((r) => (ids.every((id) => r.has(id)) ? r : new Set([...r, ...ids])))
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(mark) }
    addEventListener('scroll', onScroll, { passive: true })
    mark()
    return () => { removeEventListener('scroll', onScroll); cancelAnimationFrame(raf) }
  }, [secs])

  // arriving on /c/tos#license (or any anchor): the sections are client rendered, so scroll once they exist
  useEffect(() => {
    const id = decodeURIComponent(location.hash.slice(1))
    if (id) requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }))
  }, [])

  useEffect(() => { const b = BEATS[on]; if (b) { setPose(b[0]); say(b[1]) } }, [on])

  const total = secs.length
  const done = total > 0 && read.size >= total
  const pct = total ? Math.round((Math.min(read.size, total) / total) * 100) : 0

  return (
    <Shell name="tos" bar={(flip, light) => (
      <nav className="cknav glass">
        <a className="logo" href="/c">reokiy</a>
        <a href="/c#order">products</a><a href="/c#faq">questions</a>
        <button className="themebtn" onClick={flip} aria-label="switch theme">
          {light
            ? <svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg>
            : <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>}
        </button>
      </nav>
    )}>
      <header className="thead">
        <span className="kick">the small print, made big</span>
        <h1 className="sh2">the rules</h1>
        <p>read it once and order calmly. it&apos;s short, i promise.</p>
      </header>

      {total === 0 ? (
        <div className="tbody"><article className="md"><section><p>the terms aren&apos;t written yet. ask me in the order chat and i&apos;ll tell you how it works ♡</p></section></article></div>
      ) : (
        <div className="tbody">
          <nav className="binder" aria-label="sections">
            <ol>
              {secs.map((s, i) => (
                <li key={s.id} className={`${on === s.id ? 'on' : ''} ${read.has(s.id) ? 'read' : ''}`}>
                  <a href={`#${s.id}`}><i>{String(i + 1).padStart(2, '0')}</i>{s.title}</a>
                </li>
              ))}
            </ol>
            <div className="meter" aria-label={`${pct}% read`}><b style={{ width: `${pct}%` }} /><small>{done ? 'all read ♡' : `${pct}% read`}</small></div>
          </nav>

          <article ref={art} className="md">
            {secs.map((s, i) => (
              <section key={s.id} id={s.id} className={s.lic ? 'lic' : ''}>
                <h2><a href={`#${s.id}`} aria-label={`link to ${s.title}`}>{String(i + 1).padStart(2, '0')}</a>{s.title}</h2>
                {s.body}
              </section>
            ))}
            <div className={`stamp ${done ? 'in' : ''}`} aria-hidden={!done}>read &amp; understood</div>
          </article>

          <aside className="reader"><MascotSlot id="cs-tos" w={240} h={340} shot="full" className="tm" /></aside>
        </div>
      )}

      {fromOrder && <a className="btnp back" href="/c?order">back to your order →</a>}
    </Shell>
  )
}
