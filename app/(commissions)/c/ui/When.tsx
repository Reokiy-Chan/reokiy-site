'use client'
// The timing step: a "pick a date" button that opens the calendar as a floating popover anchored to it.
// The popover can grow to a big calendar and shrink back; Esc or a click outside closes it.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { CalendarBlank, CornersOut, CornersIn, X, CaretDown } from '@phosphor-icons/react'
import Calendar, { ymd } from './Calendar'

const DAY = 86400000
const parse = (s: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null }
const nice = (t: Date) => t.toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' }).toLowerCase()

export default function When({ value, onChange, readOnly, est, label, children }: { value: string; onChange: (v: string) => void; readOnly?: boolean; est: number; label: string; children?: ReactNode }) {
  const [state, setState] = useState<'closed' | 'open' | 'closing'>('closed')
  const [big, setBig] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const sel = parse(value)
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const away = sel ? Math.round((sel.getTime() - today.getTime()) / DAY) : null
  const rush = away !== null && away < est

  const close = (focusBack = true) => {
    setState((s) => (s === 'open' ? 'closing' : s))
    setTimeout(() => { setState('closed'); setBig(false); if (focusBack) btn.current?.focus({ preventScroll: true }) }, 200)
  }
  // open: put the focus on a day and close on an outside click
  useEffect(() => {
    if (state !== 'open') return
    const p = pop.current
    requestAnimationFrame(() => p?.querySelector<HTMLButtonElement>('.calrow button[tabindex="0"]')?.focus({ preventScroll: true }))
    const out = (e: PointerEvent) => { const t = e.target as Node; if (!p?.contains(t) && !btn.current?.contains(t)) close(false) }
    document.addEventListener('pointerdown', out)
    return () => document.removeEventListener('pointerdown', out)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])
  // Place the calendar in the configurator, outside its scrolling pane. It never changes the pane's dimensions.
  useLayoutEffect(() => {
    const p = pop.current
    if (state === 'closed' || !p) return
    const pane = btn.current?.closest<HTMLElement>('.pane')
    const host = p.parentElement!
    const place = () => {
      const pr = host.getBoundingClientRect()
      const top0 = Math.max(0, pr.top), bot0 = Math.min(window.innerHeight, pr.bottom)
      const b = btn.current!.getBoundingClientRect()
      const pad = 10
      const leftEdge = Math.max(0, pr.left) + pad
      const rightEdge = Math.min(window.innerWidth, pr.right) - pad
      p.style.maxWidth = `${Math.max(0, Math.floor(rightEdge - leftEdge))}px`
      p.style.maxHeight = `${Math.max(0, Math.floor(bot0 - top0 - pad * 2))}px`
      const h = p.offsetHeight
      const below = b.bottom + 14
      const vt = below + h <= bot0 - pad ? below : b.top - 14 - h >= top0 + pad ? b.top - 14 - h : Math.max(top0 + pad, Math.min(below, bot0 - pad - h))
      const flush = Math.abs(vt - below) > 1
      const width = p.offsetWidth
      const left = Math.max(leftEdge, Math.min(b.left, rightEdge - width))
      p.style.top = `${Math.round(vt - pr.top - host.clientTop)}px`
      p.style.left = `${Math.round(left - pr.left - host.clientLeft)}px`
      p.classList.toggle('flush', flush || left < b.left)
    }
    place()
    const ro = new ResizeObserver(place)
    ro.observe(p)
    ro.observe(host)
    pane?.addEventListener('scroll', place, { passive: true })
    window.addEventListener('resize', place)
    return () => { ro.disconnect(); pane?.removeEventListener('scroll', place); window.removeEventListener('resize', place) }
  }, [state, big])

  const quick: [string, number | null][] = [['no rush', null], ['in a week', 7], ['in 2 weeks', 14], ['in a month', 30]]
  return (
    <div className="when">
      <div className="whenrow">
        <div className="pickwrap">
        <button ref={btn} type="button" className={`pickbtn ${sel ? 'has' : ''} ${rush ? 'rush' : ''} ${state === 'open' ? 'open' : ''}`} disabled={readOnly && !sel}
          aria-haspopup="dialog" aria-expanded={state === 'open'} onClick={() => (state === 'open' ? close() : !readOnly && setState('open'))}>
          <CalendarBlank weight="duotone" className="pbi" />
          <span>
            <small>{label}</small>
            <b key={value}>{sel ? nice(sel) : 'pick a date'}</b>
            {sel && <em>{away === 0 ? 'today' : away === 1 ? 'tomorrow' : `in ${away} days`}</em>}
          </span>
          {!readOnly && <CaretDown weight="bold" className="pbc" />}
        </button>
      {state !== 'closed' && btn.current?.closest('.cfg') && createPortal(
        <div ref={pop} role="dialog" aria-label="pick a date" className={`calpop ${big ? 'big' : ''} ${state}`}
          onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close() } }}>
          <div className="calpophead">
            <span className="kick">{label}</span>
            <button type="button" onClick={() => setBig((b) => !b)} aria-label={big ? 'make the calendar smaller' : 'make the calendar bigger'} aria-pressed={big}>{big ? <CornersIn weight="bold" /> : <CornersOut weight="bold" />}</button>
            <button type="button" onClick={() => close()} aria-label="close the calendar"><X weight="bold" /></button>
          </div>
          <Calendar value={value} rushDays={est} onChange={(v) => { onChange(v); if (v) setTimeout(() => close(), 260) }} />
        </div>, btn.current.closest('.cfg')!
      )}
        </div>
        {!readOnly && (
          <div className="quick" aria-label="quick picks">
            {quick.map(([q, n]) => {
              const v = n === null ? '' : ymd(new Date(today.getTime() + n * DAY))
              return <button key={q} type="button" className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{q}</button>
            })}
          </div>
        )}
      </div>
      {children}
    </div>
  )
}
