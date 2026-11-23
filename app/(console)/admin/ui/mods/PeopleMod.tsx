'use client'

import { useEffect, useRef, useState } from 'react'
import type { HomeData, PeopleCard } from '../../lib/types'

function fmt(n: number | null): string {
  if (n == null) return '?'
  if (n >= 10_000) return `${(n / 1000).toFixed(0)}k`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return String(n)
}

function Card({ c }: { c: PeopleCard }) {
  const prev = useRef<number | null>(c.count)
  const [bump, setBump] = useState(false)
  useEffect(() => {
    const before = prev.current
    prev.current = c.count
    if (before != null && c.count != null && c.count > before) {
      setBump(true)
      const t = setTimeout(() => setBump(false), 650)
      return () => clearTimeout(t)
    }
  }, [c.count])

  const d = c.deltaPct
  const delta = d == null ? '' : d > 0 ? ` ▲${d}%` : d < 0 ? ` ▼${Math.abs(d)}%` : ' ='
  if (c.manual && c.stale) {
    return (
      <a className="flip stale" href="/admin/stats" style={{ display: 'block' }}>
        <div className="g">{fmt(c.count)}</div>
        <small>{c.platform} · update me</small>
      </a>
    )
  }
  return (
    <div className={`flip${bump ? ' bump' : ''}`}>
      <div className="g">{fmt(c.count)}</div>
      <small>{c.platform}{delta}</small>
    </div>
  )
}

export default function PeopleMod({ people }: { people: HomeData['people'] }) {
  return (
    <div className="mod">
      <div className="kick"><span>your people</span><span>vs last month</span></div>
      <div className="score">{people.map(c => <Card key={c.platform} c={c} />)}</div>
    </div>
  )
}
