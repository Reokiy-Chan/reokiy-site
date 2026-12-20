'use client'
import { useRef } from 'react'
import { speedAt, type SpeedKey } from './edit'

const W = 300
const H = 120
const P = 8
const VMAX = 3
const X = (u: number) => P + u * (W - 2 * P)
const Y = (v: number) => H - P - (Math.min(VMAX, v) / VMAX) * (H - 2 * P)
const U = (x: number) => Math.max(0, Math.min(1, (x - P) / (W - 2 * P)))
const V = (y: number) => Math.max(0.1, Math.min(VMAX, ((H - P - y) / (H - 2 * P)) * VMAX))

export const SPEED_PRESETS: [string, SpeedKey[]][] = [
  ['Constante', []],
  ['Arranca lento', [{ u: 0, v: 0.4 }, { u: 0.5, v: 1 }, { u: 1, v: 1.4 }]],
  ['Frena al final', [{ u: 0, v: 1.4 }, { u: 0.5, v: 1 }, { u: 1, v: 0.4 }]],
  ['Lento · rápido · lento', [{ u: 0, v: 0.5 }, { u: 0.5, v: 1.7 }, { u: 1, v: 0.5 }]],
  ['Pausa en el medio', [{ u: 0, v: 1.2 }, { u: 0.4, v: 1.2 }, { u: 0.5, v: 0.2 }, { u: 0.6, v: 1.2 }, { u: 1, v: 1.2 }]],
]

/** Speed curve editor: x = position in the clip, y = speed multiplier (1× line). Click empty space = new point, drag = move, double-click a point = delete. */
export default function SpeedCurve({ keys, speed, onChange }: { keys: SpeedKey[]; speed: number; onChange: (k: SpeedKey[], live?: boolean) => void }) {
  const svg = useRef<SVGSVGElement>(null)
  const drag = useRef<number | null>(null)
  const ks = [...keys].sort((a, b) => a.u - b.u)
  const pt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }
  }
  const path = Array.from({ length: 81 }, (_, i) => {
    const u = i / 80
    return `${i ? 'L' : 'M'}${X(u).toFixed(1)},${Y(speedAt(speed, ks, u)).toFixed(1)}`
  }).join(' ')
  const down = (e: React.PointerEvent) => {
    const { x, y } = pt(e)
    let hit = ks.findIndex((k) => Math.hypot(X(k.u) - x, Y(k.v) - y) < 9)
    let next = ks
    if (hit < 0) {
      next = [...ks, { u: U(x), v: V(y) }].sort((a, b) => a.u - b.u)
      hit = next.findIndex((k) => Math.abs(k.u - U(x)) < 1e-9)
      onChange(next, true)
    }
    drag.current = hit
    svg.current!.setPointerCapture(e.pointerId)
  }
  const move = (e: React.PointerEvent) => {
    const i = drag.current
    if (i === null) return
    const { x, y } = pt(e)
    const lo = i > 0 ? ks[i - 1].u + 0.005 : 0
    const hi = i < ks.length - 1 ? ks[i + 1].u - 0.005 : 1
    const next = ks.map((k, j) => (j === i ? { u: Math.max(lo, Math.min(hi, U(x))), v: V(y) } : k))
    onChange(next, true)
  }
  const up = () => {
    if (drag.current !== null) onChange(ks)
    drag.current = null
  }
  return (
    <svg ref={svg} viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 8, touchAction: 'none', cursor: 'crosshair' }} onPointerDown={down} onPointerMove={move} onPointerUp={up}>
      <line x1={P} x2={W - P} y1={Y(1)} y2={Y(1)} stroke="var(--dim)" strokeDasharray="3 3" />
      <text x={W - P - 2} y={Y(1) - 3} fontSize="8" fill="var(--dim)" textAnchor="end">1×</text>
      <text x={W - P - 2} y={Y(2) - 3} fontSize="8" fill="var(--dim)" textAnchor="end">2×</text>
      <line x1={P} x2={W - P} y1={Y(2)} y2={Y(2)} stroke="var(--line)" strokeDasharray="1 4" />
      <path d={path} fill="none" stroke="var(--acc)" strokeWidth="2" />
      {ks.map((k, i) => (
        <circle key={i} cx={X(k.u)} cy={Y(k.v)} r={5} fill="var(--acc)" stroke="#fff" strokeWidth="1.5" onDoubleClick={() => onChange(ks.filter((_, j) => j !== i))}>
          <title>{`${Math.round(k.u * 100)}% del clip · ${k.v.toFixed(2)}× (doble clic: borrar)`}</title>
        </circle>
      ))}
    </svg>
  )
}
