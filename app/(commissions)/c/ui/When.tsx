'use client'
// The timing step: a "pick a date" button that opens the calendar as a floating popover anchored to it.
// The popover can grow to a big calendar and shrink back; Esc or a click outside closes it.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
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
    setTimeout(() => { setState('closed'); setBig(false); if (focusBack) btn.current?.focus() }, 200)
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
  // the popover overlays: it is absolutely placed, kept inside the visible part of the scrolling pane (flipped
  // up or slid over the button when there is no room below) and scrolls inside itself, so it never grows the pane
  useLayoutEffect(() => {
    const p = pop.current
    if (state === 'closed' || !p) return
    let pane: HTMLElement | null = p.parentElement
    while (pane && !/(auto|scroll)/.test(getComputedStyle(pane).overflowY)) pane = pane.parentElement
    const place = () => {
      const wrap = p.parentElement!
      // the popover overlays the pane: on a big screen the pane is as tall as its content, so it makes room instead of squeezing the calendar
      if (pane) {
        const pr0 = pane.getBoundingClientRect(), b0 = btn.current!.getBoundingClientRect()
        const need = Math.ceil(b0.bottom - pr0.top + 14 + Math.min(p.scrollHeight, innerHeight * 0.8) + 20)
        pane.style.minHeight = need > pr0.height ? `${need}px` : ''
      }
      const pr = (pane ?? document.documentElement).getBoundingClientRect()
      const top0 = pane ? pr.top : 0, bot0 = pane ? pr.bottom : window.innerHeight
      const w = wrap.getBoundingClientRect(), b = btn.current!.getBoundingClientRect()
      const pad = 10
      const h = Math.min(p.scrollHeight, bot0 - top0 - pad * 2)
      const below = b.bottom + 14
      const vt = below + h <= bot0 - pad ? below : b.top - 14 - h >= top0 + pad ? b.top - 14 - h : Math.max(top0 + pad, Math.min(below, bot0 - pad - h))
      const flush = Math.abs(vt - below) > 1
      const width = p.offsetWidth
      const left = Math.min(0, (pane ? pr.right : window.innerWidth) - pad - width - w.left)
      p.style.top = `${Math.round(vt - w.top)}px`
      p.style.left = `${Math.round(left)}px`
      p.style.maxHeight = `${Math.floor(bot0 - top0 - pad * 2)}px`
      p.classList.toggle('flush', flush || left < 0)
    }
    place()
    const ro = new ResizeObserver(place)
    ro.observe(p)
    pane?.addEventListener('scroll', place, { passive: true })
    window.addEventListener('resize', place)
    return () => { ro.disconnect(); pane?.removeEventListener('scroll', place); window.removeEventListener('resize', place); if (pane) pane.style.minHeight = '' }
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
      {state !== 'closed' && (
        <div ref={pop} role="dialog" aria-label="pick a date" className={`calpop ${big ? 'big' : ''} ${state}`}
          onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close() } }}>
          <div className="calpophead">
            <span className="kick">{label}</span>
            <button type="button" onClick={() => setBig((b) => !b)} aria-label={big ? 'make the calendar smaller' : 'make the calendar bigger'} aria-pressed={big}>{big ? <CornersIn weight="bold" /> : <CornersOut weight="bold" />}</button>
            <button type="button" onClick={() => close()} aria-label="close the calendar"><X weight="bold" /></button>
          </div>
          <Calendar value={value} rushDays={est} onChange={(v) => { onChange(v); if (v) setTimeout(() => close(), 260) }} />
        </div>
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
