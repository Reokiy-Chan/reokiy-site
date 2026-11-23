'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import type { MapPoint, ViewData } from '../lib/types'
import { project, type MapKind } from '../lib/project'

const svgCache: Partial<Record<MapKind, Promise<string>>> = {}
function loadSvg(kind: MapKind): Promise<string> {
  return (svgCache[kind] ??= fetch(`/admin/map-${kind}.svg`)
    .then(r => { if (!r.ok) throw new Error('map'); return r.text() })
    .then(t => t.replace('<svg ', '<svg preserveAspectRatio="none" aria-hidden="true" focusable="false" '))
    .catch(() => { delete svgCache[kind]; return '' }))
}

const keyOf = (p: MapPoint) => `${p.cc}|${p.city}|${p.bad ? 1 : 0}`

/** Size class by tercile of n within the view. */
function sizeClasses(points: MapPoint[]): Record<string, string> {
  const ns = points.map(p => p.n)
  const out: Record<string, string> = {}
  for (const p of points) {
    const below = ns.filter(n => n < p.n).length / ns.length
    out[keyOf(p)] = below >= 2 / 3 ? 's3' : below >= 1 / 3 ? 's2' : 's1'
  }
  return out
}

interface Props { view: ViewData | null; viewKey: string; live: boolean }

export default function WorldMap({ view, viewKey, live }: Props) {
  const [kind, setKind] = useState<MapKind>('desk')
  const [svg, setSvg] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const prevKeys = useRef<Set<string> | null>(null)
  const [fresh, setFresh] = useState<Set<string>>(new Set())

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    const pick = () => setKind(mq.matches ? 'phone' : 'desk')
    pick()
    mq.addEventListener('change', pick)
    return () => mq.removeEventListener('change', pick)
  }, [])

  useEffect(() => {
    let off = false
    loadSvg(kind).then(t => { if (!off) setSvg(t) })
    return () => { off = true }
  }, [kind])

  const countries = view?.countries
  useEffect(() => {
    const root = box.current
    if (!root) return
    const hot = new Set(countries ?? [])
    root.querySelectorAll<SVGPathElement>('path[data-cc]').forEach(el => {
      el.classList.toggle('hot', hot.has(el.getAttribute('data-cc') ?? ''))
    })
  }, [svg, countries])

  const points = view?.points
  const placed = useMemo(() => {
    const list = points ?? []
    const sizes = sizeClasses(list)
    return list.flatMap(p => {
      const xy = project(kind, p.lat, p.lon)
      return xy ? [{ p, xy, key: keyOf(p), size: sizes[keyOf(p)] }] : []
    })
  }, [points, kind])

  // live view: arrivals not present in the previous poll drop in
  useEffect(() => {
    if (!live) { prevKeys.current = null; return }
    const now = new Set(placed.map(x => x.key))
    const prev = prevKeys.current
    prevKeys.current = now
    if (!prev) return
    const added = [...now].filter(k => !prev.has(k))
    if (!added.length) return
    setFresh(f => new Set([...f, ...added]))
    const t = setTimeout(() => setFresh(f => { const n = new Set(f); added.forEach(k => n.delete(k)); return n }), 3500)
    return () => clearTimeout(t)
  }, [placed, live])

  return (
    <div className="mapbox" role="img" aria-label={view ? `${view.kick} · ${view.big}` : 'world map'}>
      <div className="mapsvg" ref={box} dangerouslySetInnerHTML={{ __html: svg }} />
      <div className="layer" key={viewKey}>
        {placed.map(({ p, xy, key, size }) => (
          <span key={key} className={`ping ${size}${p.bad ? ' bad' : ''}${live && fresh.has(key) ? ' new fresh' : ''}`}
            style={{ left: `${xy[0]}%`, top: `${xy[1]}%` }}>
            <span className="hit" /><i /><span className="tip">{p.label}</span>
          </span>
        ))}
      </div>
    </div>
  )
}
