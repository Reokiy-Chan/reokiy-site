'use client'

import { useState } from 'react'
import type { PointerEvent } from 'react'

export interface LineSeries { key: string; color: string; values: (number | null)[]; hidden?: boolean }
interface Props { series: LineSeries[]; labels: string[]; height: number; ariaLabel: string; unit: string; normalize?: boolean }

const W = 600

export function fmtNum(n: number): string {
  if (!Number.isFinite(n)) return '0'
  return n >= 10000 ? (n / 1000).toFixed(1) + 'k' : Math.round(n).toLocaleString('en')
}

export function LineChart({ series, labels, height, ariaLabel, unit, normalize }: Props) {
  const n = labels.length
  const [hover, setHover] = useState<{ i: number; key: string } | null>(null)

  // scaled values per series (normalize: divide by the first non-null value)
  const scaled = series.map(s => {
    const first = s.values.find((v): v is number => v != null && Number.isFinite(v) && v !== 0)
    return s.values.map(v => {
      if (v == null || !Number.isFinite(v)) return null
      return normalize ? (first ? v / first : 1) : v
    })
  })
  const nums = scaled.filter((_, k) => !series[k].hidden).flat().filter((v): v is number => v != null)
  let lo = 0
  let hi = nums.length ? Math.max(...nums) : 1
  if (normalize) { lo = nums.length ? Math.min(1, ...nums) : 0; hi = nums.length ? Math.max(1, ...nums) : 1 }
  if (!(hi > lo)) hi = lo + 1
  const pad = 14
  const X = (i: number) => (n > 1 ? (i / (n - 1)) * W : W / 2)
  const Y = (v: number) => height - pad - ((v - lo) / (hi - lo)) * (height - pad * 2)

  // one point list per run of non-null values (null = gap)
  const segs = (vals: (number | null)[]) => {
    const out: [number, number][][] = []
    let cur: [number, number][] = []
    const flush = () => { if (cur.length) out.push(cur); cur = [] }
    vals.forEach((v, i) => { if (v == null) flush(); else cur.push([X(i), Y(v)]) })
    flush()
    return out
  }
  const pts = (s: [number, number][]) => (s.length === 1 ? [s[0], s[0]] : s).map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!n) return
    const r = e.currentTarget.getBoundingClientRect()
    if (!r.width || !r.height) return
    const i = n > 1 ? Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1)))) : 0
    const py = ((e.clientY - r.top) / r.height) * height
    let best = series.length ? series[0].key : ''
    let bd = Infinity
    series.forEach((s, k) => {
      if (s.hidden) return
      const v = scaled[k][i]
      const d = v == null ? Infinity : Math.abs(Y(v) - py)
      if (d < bd) { bd = d; best = s.key }
    })
    setHover({ i, key: best })
  }

  let tip: { left: number; top: number; text: string; color: string; dot: boolean } | null = null
  if (hover && hover.i < n) {
    const k = series.findIndex(s => s.key === hover.key)
    const s = k >= 0 ? series[k] : null
    const raw = s ? s.values[hover.i] : null
    const label = labels[hover.i] ?? ''
    if (s && !s.hidden) {
      const v = scaled[k][hover.i]
      tip = raw != null && v != null
        ? { left: (X(hover.i) / W) * 100, top: (Y(v) / height) * 100, text: `${series.length > 1 ? s.key + ' ' : ''}${fmtNum(raw)} ${unit} · ${label}`, color: s.color, dot: true }
        : { left: (X(hover.i) / W) * 100, top: 50, text: `no data yet · ${label}`, color: s.color, dot: false }
    }
  }

  const single = series.length === 1 && !series[0].hidden
  const sh = tip ? (tip.left < 18 ? '0' : tip.left > 82 ? '-100%' : '-50%') : '-50%'

  return (
    <div className="lc" onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)} style={{ touchAction: 'pan-y' }}>
      <svg className="chart" viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" role="img" aria-label={ariaLabel}>
        <g stroke="rgba(240,160,184,.14)">
          {[0.25, 0.5, 0.75].map(f => <line key={f} x1="0" x2={W} y1={height * f} y2={height * f} vectorEffect="non-scaling-stroke" />)}
        </g>
        {series.map((s, k) => {
          const parts = segs(scaled[k])
          return (
            <g key={s.key} style={{ opacity: s.hidden ? 0 : 1, transition: 'opacity .3s' }}>
              {single && parts.filter(p => p.length > 1).map((p, j) => (
                <polygon key={'f' + j} points={`${p[0][0].toFixed(1)},${height} ${pts(p)} ${p[p.length - 1][0].toFixed(1)},${height}`} fill="rgba(240,160,184,.12)" />
              ))}
              {parts.map((p, j) => (
                <polyline key={j} points={pts(p)} fill="none" stroke={s.color} strokeWidth={single ? 3 : 2.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              ))}
            </g>
          )
        })}
      </svg>
      {tip && (
        <div className="lc-tip" style={{ left: `${tip.left}%`, top: `${tip.top}%` }}>
          {tip.dot && <b style={{ background: tip.color }} />}
          <span style={{ transform: `translate(${sh},-34px)` }}>{tip.text}</span>
        </div>
      )}
    </div>
  )
}
