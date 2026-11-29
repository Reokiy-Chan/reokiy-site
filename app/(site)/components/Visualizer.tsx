'use client'
import { useEffect, useRef, type RefObject } from 'react'
import { reducedMotion } from '../lib/motion'

/** Frequency bars + waveform line. Reads the analyser from `an.current` (null until the first user gesture). */
export default function Visualizer({ an }: { an: RefObject<AnalyserNode | null> }) {
  const cv = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const c = cv.current
    const cx = c?.getContext('2d')
    if (!c || !cx) return
    const still = reducedMotion()
    let buf: Uint8Array<ArrayBuffer> | null = null
    let wbuf: Uint8Array<ArrayBuffer> | null = null
    let raf = 0
    let seen = true
    let lastDraw = 0
    const draw = (now: number) => {
      raf = 0
      if (!seen) return
      raf = requestAnimationFrame(draw)
      // no analyser yet (nothing has played): the idle ripple is ~2px, so 20 fps looks identical
      if (!an.current && now - lastDraw < 50) return
      lastDraw = now
      const W = c.width
      const Hh = c.height
      const a = an.current
      if (a && (!buf || buf.length !== a.frequencyBinCount)) {
        buf = new Uint8Array(a.frequencyBinCount)
        wbuf = new Uint8Array(a.fftSize)
      }
      cx.clearRect(0, 0, W, Hh)
      if (a && buf && wbuf) {
        a.getByteFrequencyData(buf)
        a.getByteTimeDomainData(wbuf)
      }
      const live = !!(a && buf && wbuf)
      const n = 48
      for (let i = 0; i < n; i++) {
        const v = live ? buf![Math.floor((i * buf!.length) / n / 1.4)] / 255 : 0.04
        const h = Math.max(4, v * Hh * 0.8)
        cx.fillStyle = i % 2 ? '#f0a0b8' : '#e48aa0'
        cx.beginPath()
        cx.roundRect(i * (W / n) + 2, Hh - h - 10, W / n - 4, h, 4)
        cx.fill()
      }
      cx.strokeStyle = '#c41428'
      cx.lineWidth = 3
      cx.beginPath()
      for (let i = 0; i < W; i++) {
        const v = live ? (wbuf![Math.floor((i * wbuf!.length) / W)] - 128) / 128 : still ? 0 : Math.sin(i / 30 + now / 400) * 0.02
        const y = Hh * 0.4 + v * Hh * 0.35
        if (i) cx.lineTo(i, y)
        else cx.moveTo(i, y)
      }
      cx.stroke()
    }
    const io = new IntersectionObserver((es) => {
      seen = es[0].isIntersecting
      if (seen && !raf) raf = requestAnimationFrame(draw)
    })
    io.observe(c)
    raf = requestAnimationFrame(draw)
    return () => { io.disconnect(); cancelAnimationFrame(raf) }
  }, [an])

  return <canvas id="viz" width={640} height={260} ref={cv} />
}
