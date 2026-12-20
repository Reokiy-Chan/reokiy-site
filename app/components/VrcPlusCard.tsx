'use client'
// The VRChat Plus gift card: shown when someone redeems a gift, and as the preview in the rewards room.
// Own artwork (no VRChat logo): a night-wine card with a foil sweep, a big plus, the length of the gift and the code or link.
import { useRef } from 'react'
import './vrcplus-card.css'

export const plusLabel = (months: number) => `${months} ${months === 1 ? 'month' : 'months'}`

export default function VrcPlusCard({ months, code, from = 'reokiy', className = '' }: { months: number; code?: string; from?: string; className?: string }) {
  const el = useRef<HTMLDivElement>(null)
  // the card leans toward the pointer; the foil follows it
  const lean = (e: React.PointerEvent) => {
    const c = el.current
    if (!c) return
    const r = c.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5
    const y = (e.clientY - r.top) / r.height - 0.5
    c.style.setProperty('--vx', String(x))
    c.style.setProperty('--vy', String(y))
  }
  const rest = () => { el.current?.style.setProperty('--vx', '0'); el.current?.style.setProperty('--vy', '0') }
  return (
    <div className={`vcp ${className}`.trim()} ref={el} onPointerMove={lean} onPointerLeave={rest} role="img" aria-label={`VRChat Plus gift card, ${plusLabel(months)}, from ${from}`}>
      <div className="vcp-card">
        <span className="vcp-foil" aria-hidden="true" />
        <span className="vcp-plus" aria-hidden="true">+</span>
        <div className="vcp-top"><b>vrchat plus</b><small>gift card</small></div>
        <div className="vcp-mid"><strong>{months}</strong><span>{months === 1 ? 'month' : 'months'}<br />of plus</span></div>
        <div className="vcp-bot">
          <small>a gift from {from} ♡</small>
          {code && <code>{code}</code>}
        </div>
      </div>
    </div>
  )
}
