'use client'
// The book over the panel: a page per job, each with a real capture of the panel and the numbers drawn on it.
import { useEffect, useRef, useState } from 'react'
import { CaretLeft, CaretRight, X } from '@phosphor-icons/react'
import { PAGES, type Page } from './guideData'
import './guide.css'

export default function Guide({ onClose, go }: { onClose: () => void; go: (tab: NonNullable<Page['go']>['tab']) => void }) {
  const [i, setI] = useState(() => { const n = Number(localStorage.getItem('cm-book') ?? 0); return n >= 0 && n < PAGES.length ? n : 0 })
  const [turn, setTurn] = useState<'next' | 'prev' | null>(null)
  const leaf = useRef<HTMLDivElement>(null)
  const p = PAGES[i]

  const to = (n: number) => {
    if (n === i || n < 0 || n >= PAGES.length || turn) return
    const dir = n > i ? 'next' : 'prev'
    setTurn(dir)
    // the leaf folds away, the page changes behind it, then the new one unfolds
    window.setTimeout(() => { setI(n); localStorage.setItem('cm-book', String(n)); setTurn(null) }, 260)
  }
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') to(i + 1)
      else if (e.key === 'ArrowLeft') to(i - 1)
    }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  })

  const parts = [...new Set(PAGES.map((x) => x.part))]
  return (
    <div className="gbook-veil" role="dialog" aria-modal="true" aria-label="panel guide" onClick={onClose}>
      <div className="gbook" onClick={(e) => e.stopPropagation()}>
        <button className="gx" onClick={onClose} aria-label="close"><X size={18} weight="bold" /></button>
        <nav className="gtabs" aria-label="chapters">
          {parts.map((part) => (
            <div key={part}>
              <small>{part}</small>
              {PAGES.map((x, n) => x.part === part && <button key={x.id} className={n === i ? 'on' : ''} onClick={() => to(n)}>{x.title.replace(/^\d · /, '')}</button>)}
            </div>
          ))}
        </nav>
        <div className="gspread">
          <section className="gleft">
            <small className="gpart">{p.part} · page {i + 1} of {PAGES.length}</small>
            <h2>{p.title}</h2>
            <p className="glead">{p.lead}</p>
            <ol>{p.steps.map((s, n) => <li key={n}><b>{n + 1}</b><span>{s}</span></li>)}</ol>
            {p.tip && <p className="gtip"><b>careful</b>{p.tip}</p>}
            {p.go && <button className="ggo" onClick={() => go(p.go!.tab)}>{p.go.label} →</button>}
          </section>
          <section className="gright">
            <div ref={leaf} className={`gleaf ${turn ? `turn-${turn}` : ''}`}>
              <img src={`/admin-guide/${p.id}.webp`} alt={`panel capture: ${p.title}`} />
            </div>
          </section>
        </div>
        <div className="gfoot">
          <button onClick={() => to(i - 1)} disabled={i === 0} aria-label="previous page"><CaretLeft weight="bold" /></button>
          <span className="gdots">{PAGES.map((x, n) => <i key={x.id} className={n === i ? 'on' : ''} />)}</span>
          <button onClick={() => to(i + 1)} disabled={i === PAGES.length - 1} aria-label="next page"><CaretRight weight="bold" /></button>
        </div>
      </div>
    </div>
  )
}
