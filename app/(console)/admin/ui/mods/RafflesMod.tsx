'use client'

import { useRef, useState } from 'react'
import type { HomeData } from '../../lib/types'

const CAPS: [number, number, string][] = [
  [10, 44, '#f0a0b8'], [34, 52, '#c41428'], [56, 40, '#fde8ef'], [18, 62, '#ffd27a'],
  [44, 64, '#b48cff'], [62, 58, '#f0a0b8'], [28, 34, '#c41428'],
]

function left(endsAt: string | undefined, now: number): string | null {
  if (!endsAt) return null
  const ms = Date.parse(endsAt) - now
  if (!Number.isFinite(ms)) return null
  if (ms <= 0) return 'ending'
  const m = Math.floor(ms / 60_000)
  if (m < 60) return `${Math.max(m, 1)}m left`
  const h = Math.floor(m / 60)
  return h < 48 ? `${h}h left` : `${Math.floor(h / 24)}d left`
}

export default function RafflesMod({ raffles, now }: { raffles: HomeData['raffles']; now: number }) {
  const [shaking, setShaking] = useState(false)
  const t = useRef<ReturnType<typeof setTimeout> | null>(null)
  const shake = () => {
    setShaking(true)
    if (t.current) clearTimeout(t.current)
    t.current = setTimeout(() => setShaking(false), 650)
  }
  return (
    <div className="mod">
      <div className="kick"><span>raffles</span><span>{raffles.totalEntries} in · tap the dome</span></div>
      <div className="machine">
        <div>
          <button type="button" className={`dome${shaking ? ' shake' : ''}`} onClick={shake} aria-label="shake the raffle machine">
            {CAPS.map(([x, y, c]) => <i key={x} style={{ left: x, top: y, background: c }} />)}
          </button>
          <div className="mbase">{raffles.totalEntries}</div>
        </div>
        <div className="slips">
          {raffles.active.length === 0 ? (
            <div className="empty">no raffles running. <a href="/admin/classic/raffles">start one in the old room</a></div>
          ) : raffles.active.map(r => {
            const l = left(r.endsAt, now)
            return (
              <a className="slip" href="/admin/classic/raffles" key={r.id}>
                <div className="g">{r.title}</div>
                <small className="dim">{r.entries} in{l ? ` · ${l}` : ''}</small>
              </a>
            )
          })}
        </div>
      </div>
    </div>
  )
}
