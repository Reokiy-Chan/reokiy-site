'use client'
// A month calendar for "need it by": the browser's date input looks different everywhere and
// cannot show the rush zone. Value is 'YYYY-MM-DD' like d.date; '' is no date.
import { useEffect, useMemo, useRef, useState } from 'react'
import { CaretLeft, CaretRight, X } from '@phosphor-icons/react'

const DAY = 86400000
const pad = (n: number) => String(n).padStart(2, '0')
/** local calendar date, not UTC (toISOString would shift it near midnight) */
export const ymd = (t: Date) => `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`
const parse = (s: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null }
const startOfDay = (t: Date) => new Date(t.getFullYear(), t.getMonth(), t.getDate())
const addDays = (t: Date, n: number) => new Date(t.getFullYear(), t.getMonth(), t.getDate() + n)
const WEEK = ['mo', 'tu', 'we', 'th', 'fr', 'sa', 'su']
const monthName = (t: Date) => t.toLocaleDateString('en', { month: 'long' }).toLowerCase()
const longName = (t: Date) => t.toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' }).toLowerCase()

export default function Calendar({ value, onChange, readOnly, rushDays = 0, rushHint }: { value: string; onChange: (v: string) => void; readOnly?: boolean; rushDays?: number; rushHint?: string }) {
  const today = useMemo(() => startOfDay(new Date()), [])
  const sel = parse(value)
  const [view, setView] = useState(() => { const b = sel ?? today; return new Date(b.getFullYear(), b.getMonth(), 1) })
  const [focus, setFocus] = useState<Date>(sel ?? today)
  const [dir, setDir] = useState<1 | -1>(1)
  const grid = useRef<HTMLDivElement>(null)
  const wantFocus = useRef(false)
  // the selected date can change from outside (the demo fills it in): follow it
  useEffect(() => {
    const s = parse(value)
    if (!s) return
    setFocus(s)
    setView((v) => (v.getFullYear() === s.getFullYear() && v.getMonth() === s.getMonth() ? v : new Date(s.getFullYear(), s.getMonth(), 1)))
  }, [value])
  useEffect(() => {
    if (!wantFocus.current) return
    wantFocus.current = false
    grid.current?.querySelector<HTMLButtonElement>(`[data-d="${ymd(focus)}"]`)?.focus({ preventScroll: true })
  }, [focus, view])

  const rushEnd = addDays(today, rushDays) // days before this are sooner than her usual time
  const first = view
  const lead = (first.getDay() + 6) % 7 // monday first
  const daysIn = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  const cells: (Date | null)[] = [...Array.from({ length: lead }, () => null), ...Array.from({ length: daysIn }, (_, i) => new Date(first.getFullYear(), first.getMonth(), i + 1))]
  while (cells.length % 7) cells.push(null)
  const atStart = first.getFullYear() === today.getFullYear() && first.getMonth() === today.getMonth()

  const move = (m: number) => { setDir(m > 0 ? 1 : -1); setView((v) => new Date(v.getFullYear(), v.getMonth() + m, 1)) }
  const goTo = (t: Date) => {
    const c = t < today ? today : t
    if (c.getMonth() !== view.getMonth() || c.getFullYear() !== view.getFullYear()) { setDir(c > view ? 1 : -1); setView(new Date(c.getFullYear(), c.getMonth(), 1)) }
    wantFocus.current = true
    setFocus(c)
  }
  const pick = (t: Date) => { if (readOnly || t < today) return; onChange(ymd(t)); setFocus(t) }
  const key = (e: React.KeyboardEvent, t: Date) => {
    const map: Record<string, () => Date> = {
      ArrowLeft: () => addDays(t, -1), ArrowRight: () => addDays(t, 1), ArrowUp: () => addDays(t, -7), ArrowDown: () => addDays(t, 7),
      Home: () => addDays(t, -((t.getDay() + 6) % 7)), End: () => addDays(t, 6 - ((t.getDay() + 6) % 7)),
      PageUp: () => new Date(t.getFullYear(), t.getMonth() - 1, Math.min(t.getDate(), 28)), PageDown: () => new Date(t.getFullYear(), t.getMonth() + 1, Math.min(t.getDate(), 28)),
    }
    const f = map[e.key]
    if (f) { e.preventDefault(); goTo(f()) }
  }
  const away = sel ? Math.round((sel.getTime() - today.getTime()) / DAY) : null
  const rush = sel ? sel < rushEnd : false
  // the roving tab stop: the focused day if it is in this month, else the selected day, else the first open day
  const inView = (t: Date | null) => !!t && t.getMonth() === view.getMonth() && t.getFullYear() === view.getFullYear()
  const stop = inView(focus) && focus >= today ? ymd(focus) : inView(sel) ? value : ymd(atStart ? today : first)

  return (
    <div className={`cal ${readOnly ? 'ro' : ''}`}>
      <div className="calhead">
        <button type="button" className="calnav" onClick={() => move(-1)} disabled={atStart} aria-label="previous month"><CaretLeft weight="bold" /></button>
        <b key={ymd(view)} className={dir > 0 ? 'fwd' : 'back'} aria-live="polite">{monthName(view)} <small>{view.getFullYear()}</small></b>
        <button type="button" className="calnav" onClick={() => move(1)} aria-label="next month"><CaretRight weight="bold" /></button>
      </div>
      <div className="calweek" aria-hidden="true">{WEEK.map((w) => <span key={w}>{w}</span>)}</div>
      <div ref={grid} key={ymd(view)} className={`calgrid ${dir > 0 ? 'fwd' : 'back'}`} role="grid" aria-label={`${monthName(view)} ${view.getFullYear()}`}>
        {Array.from({ length: cells.length / 7 }, (_, r) => (
          <div key={r} role="row" className="calrow">
            {cells.slice(r * 7, r * 7 + 7).map((t, c) => {
              if (!t) return <span key={c} role="gridcell" className="calblank" />
              const id = ymd(t)
              const past = t < today
              const isSel = id === value
              const isToday = t.getTime() === today.getTime()
              const soon = !past && t < rushEnd
              return (
                <span key={c} role="gridcell" aria-selected={isSel}>
                  <button type="button" data-d={id} tabIndex={id === stop ? 0 : -1} disabled={past || (readOnly && !isSel)}
                    className={`${isSel ? 'sel' : ''} ${isToday ? 'today' : ''} ${soon ? 'soon' : ''}`}
                    aria-label={`${longName(t)}${isToday ? ', today' : ''}${soon ? ', sooner than usual' : ''}`}
                    aria-pressed={isSel}
                    onClick={() => pick(t)} onKeyDown={(e) => key(e, t)} onFocus={() => setFocus(t)}>
                    {t.getDate()}
                  </button>
                </span>
              )
            })}
          </div>
        ))}
      </div>
      <div className="calfoot">
        {sel ? (
          <span className={`calpick ${rush ? 'rush' : ''}`} key={value}>
            <b>{longName(sel)}</b>
            <small>{away === 0 ? 'today' : away === 1 ? 'tomorrow' : `in ${away} days`}{rush && rushHint ? ` · ${rushHint}` : ''}</small>
          </span>
        ) : <span className="calpick none"><small>no date, no rush ♡</small></span>}
        {rushDays > 0 && <span className="callegend"><i />sooner than her usual {rushDays} days</span>}
        {sel && !readOnly && <button type="button" className="calclear" onClick={() => onChange('')}><X weight="bold" />clear</button>}
      </div>
    </div>
  )
}
