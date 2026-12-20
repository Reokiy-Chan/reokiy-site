'use client'
// Resizable panels of the studio: a persisted size + a drag grip (double click = back to the default). Panels that hold the 3D view
// fire a window `resize` after every change so the viewer re-fits.
import { useEffect, useState, type CSSProperties, type PointerEvent as RPointerEvent } from 'react'

const KEY = 'animlab-size-'
export function useSize(key: string, def: number, min: number, max: number): [number, (n: number) => void, () => void] {
  const [n, set] = useState(def)
  useEffect(() => {
    try {
      const v = +(localStorage.getItem(KEY + key) ?? NaN)
      if (v >= min && v <= max) set(v)
    } catch {}
  }, [key, min, max])
  useEffect(() => {
    const id = requestAnimationFrame(() => window.dispatchEvent(new Event('resize')))
    return () => cancelAnimationFrame(id)
  }, [n])
  const put = (v: number) => {
    const c = Math.round(Math.max(min, Math.min(max, v)))
    set(c)
    try { localStorage.setItem(KEY + key, String(c)) } catch {}
  }
  return [n, put, () => put(def)]
}

/** `invert`: the panel grows when the pointer moves left / up (it sits to the right of / below its grip). */
export function Grip({ axis, size, set, reset, invert, style }: { axis: 'x' | 'y'; size: number; set: (n: number) => void; reset: () => void; invert?: boolean; style?: CSSProperties }) {
  const down = (e: RPointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    const el = e.currentTarget
    el.setPointerCapture(e.pointerId) // keeps the drag alive over the preview iframe
    const p0 = axis === 'x' ? e.clientX : e.clientY
    const s0 = size
    const move = (ev: PointerEvent) => set(s0 + ((axis === 'x' ? ev.clientX : ev.clientY) - p0) * (invert ? -1 : 1))
    const up = () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
  }
  return (
    <div
      className={`grip ${axis}`}
      onPointerDown={down}
      onDoubleClick={reset}
      title="Arrastra para cambiar el tamaño · doble clic = tamaño original"
      style={{ position: 'absolute', zIndex: 60, touchAction: 'none', ...(axis === 'x' ? { width: 8, top: 0, bottom: 0, cursor: 'col-resize' } : { height: 8, left: 0, right: 0, cursor: 'row-resize' }), ...style }}
    />
  )
}
