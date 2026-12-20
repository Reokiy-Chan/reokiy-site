'use client'
import { useEffect, useRef } from 'react'
import './scrollbars.css'

/**
 * Page scrollbar, drawn by us: a slim rounded thumb that eases toward the real position (never jumps), fades in while the page
 * scrolls or the edge is hovered, fades out ~1 s later, and can be dragged or clicked like a normal one. The native bar is hidden on
 * the root (scrollbars.css); inner scrollers keep native bars, styled the same way and flagged with data-sb while they scroll.
 */
export default function ScrollBars() {
  const track = useRef<HTMLDivElement>(null)
  const thumb = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const t = track.current!, th = thumb.current!
    const root = document.documentElement
    let hideT: ReturnType<typeof setTimeout> | undefined
    let raf = 0
    let y = 0, h = 40 // eased thumb position / height (px)
    let drag: { startY: number; startScroll: number } | null = null
    let hover = false
    const timers = new WeakMap<Element, ReturnType<typeof setTimeout>>()

    const metrics = () => {
      const view = innerHeight, total = root.scrollHeight
      const max = Math.max(1, total - view)
      const th0 = Math.max(48, (view / total) * view)
      const ty = (scrollY / max) * (view - th0)
      return { view, total, max, th0, ty, scrollable: total > view + 4 }
    }
    const show = () => {
      t.classList.add('on')
      clearTimeout(hideT)
      hideT = setTimeout(() => { if (!hover && !drag) t.classList.remove('on') }, 1000)
    }
    const tick = () => {
      raf = 0
      const m = metrics()
      t.hidden = !m.scrollable
      y += (m.ty - y) * 0.28
      h += (m.th0 - h) * 0.28
      th.style.height = `${h.toFixed(1)}px`
      th.style.transform = `translateY(${y.toFixed(1)}px)`
      if (Math.abs(m.ty - y) > 0.3 || Math.abs(m.th0 - h) > 0.3) raf = requestAnimationFrame(tick)
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick) }
    const onScroll = (e: Event) => {
      const el = e.target instanceof Element ? e.target : null
      if (el && el !== root) { // an inner scroller: flag it so its native bar fades in
        el.setAttribute('data-sb', '')
        clearTimeout(timers.get(el))
        timers.set(el, setTimeout(() => el.removeAttribute('data-sb'), 900))
        return
      }
      show(); kick()
    }
    const onResize = () => { show(); kick() }

    const onDown = (e: PointerEvent) => {
      e.preventDefault()
      t.setPointerCapture(e.pointerId)
      const r = th.getBoundingClientRect()
      if (e.clientY < r.top || e.clientY > r.bottom) { // click on the track: jump there (centred on the pointer)
        const m = metrics()
        scrollTo({ top: ((e.clientY - m.th0 / 2) / (m.view - m.th0)) * m.max, behavior: 'smooth' })
        show()
        return
      }
      drag = { startY: e.clientY, startScroll: scrollY }
      t.classList.add('drag')
    }
    const onMove = (e: PointerEvent) => {
      if (!drag) return
      const m = metrics()
      scrollTo({ top: drag.startScroll + ((e.clientY - drag.startY) / (m.view - m.th0)) * m.max, behavior: 'instant' })
    }
    const onUp = () => { drag = null; t.classList.remove('drag'); show() }
    const onEnter = () => { hover = true; show() }
    const onLeave = () => { hover = false; show() }
    // reveal when the pointer nears the right edge
    const onPointer = (e: PointerEvent) => { if (innerWidth - e.clientX < 18) show() }

    addEventListener('scroll', onScroll, { capture: true, passive: true })
    addEventListener('resize', onResize, { passive: true })
    addEventListener('pointermove', onPointer, { passive: true })
    t.addEventListener('pointerdown', onDown)
    t.addEventListener('pointermove', onMove)
    t.addEventListener('pointerup', onUp)
    t.addEventListener('pointercancel', onUp)
    t.addEventListener('pointerenter', onEnter)
    t.addEventListener('pointerleave', onLeave)
    const ro = new ResizeObserver(onResize) // content growing (sections mounting) changes the thumb
    ro.observe(document.body)
    const m0 = metrics(); y = m0.ty; h = m0.th0; kick()
    return () => {
      removeEventListener('scroll', onScroll, true)
      removeEventListener('resize', onResize)
      removeEventListener('pointermove', onPointer)
      ro.disconnect()
      cancelAnimationFrame(raf)
      clearTimeout(hideT)
    }
  }, [])

  return (
    <div ref={track} className="rk-sb" aria-hidden="true" hidden>
      <div ref={thumb} className="rk-sb-thumb" />
    </div>
  )
}
