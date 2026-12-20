'use client'
import { useEffect, useRef, type RefObject } from 'react'
import { reducedMotion } from '../lib/motion'

type Bytes = Uint8Array<ArrayBuffer>

/** One analyser reading per animation frame, shared by everything that reacts to the record. */
export type Frame = {
  freq: Bytes
  wave: Bytes
  /** 0..1 energy of the lowest bins (kick / bass). */
  bass: number
  /** 0..1 overall loudness. */
  level: number
  /** True on the frame a kick lands. */
  beat: boolean
  /** Real (or ghost) signal this frame; false = idle. */
  live: boolean
}
export type Spectrum = {
  read(now: number): Frame
  /** Silent mode: no audio, so a made-up groove keeps the room moving. */
  ghost: boolean
}

export function createSpectrum(an: RefObject<AnalyserNode | null>): Spectrum {
  let freq: Bytes = new Uint8Array(128)
  let wave: Bytes = new Uint8Array(256).fill(128)
  const f: Frame = { freq, wave, bass: 0, level: 0, beat: false, live: false }
  let at = -1
  let slow = 0
  let prev = 0
  let lastBeat = 0
  const sp: Spectrum = {
    ghost: false,
    read(now) {
      if (now === at) return f // several readers in the same frame share one reading
      at = now
      f.beat = false
      const a = an.current
      if (sp.ghost) {
        // ~120 bpm: a kick every 500 ms, a soft hiss on top
        const kick = Math.exp(-((now / 500) % 1) * 7)
        for (let i = 0; i < freq.length; i++) {
          const x = i / freq.length
          const v = (1 - x) * (0.3 + (x < 0.1 ? 0.6 : 0.2) * kick) + 0.08 * Math.sin(now / 260 + i * 0.7)
          freq[i] = Math.max(0, Math.min(255, v * 255))
        }
        for (let i = 0; i < wave.length; i++) wave[i] = 128 + 34 * kick * Math.sin(i / 6 + now / 90)
        f.live = true
      } else if (a) {
        if (freq.length !== a.frequencyBinCount) f.freq = freq = new Uint8Array(a.frequencyBinCount)
        if (wave.length !== a.fftSize) f.wave = wave = new Uint8Array(a.fftSize)
        a.getByteFrequencyData(freq)
        a.getByteTimeDomainData(wave)
        f.live = true
      } else {
        if (f.live) {
          freq.fill(0)
          wave.fill(128)
        }
        f.live = false
      }
      const nb = Math.max(2, Math.round(freq.length / 32))
      let b = 0
      for (let i = 0; i < nb; i++) b += freq[i]
      b /= nb * 255
      let l = 0
      for (let i = 0; i < freq.length; i++) l += freq[i]
      l /= freq.length * 255
      f.bass = b
      f.level = l
      slow += (b - slow) * 0.03
      if (f.live && b > 0.3 && b > slow * 1.12 && b > prev && now - lastBeat > 290) {
        f.beat = true
        lastBeat = now
      }
      prev = b
      return f
    },
  }
  return sp
}

/** Runs `draw` every frame while the canvas is on screen; idle frames are throttled to ~20 fps. */
function useCanvasLoop(cv: RefObject<HTMLCanvasElement | null>, spec: Spectrum, draw: (cx: CanvasRenderingContext2D, c: HTMLCanvasElement, f: Frame, now: number) => void) {
  const fn = useRef(draw)
  fn.current = draw
  useEffect(() => {
    const c = cv.current
    const cx = c?.getContext('2d')
    if (!c || !cx) return
    let raf = 0
    let seen = true
    let lastDraw = 0
    const tick = (now: number) => {
      raf = 0
      if (!seen) return
      raf = requestAnimationFrame(tick)
      const f = spec.read(now)
      if (!f.live && now - lastDraw < 50) return
      lastDraw = now
      fn.current(cx, c, f, now)
    }
    const io = new IntersectionObserver((es) => {
      seen = es[0].isIntersecting
      if (seen && !raf) raf = requestAnimationFrame(tick)
    })
    io.observe(c)
    raf = requestAnimationFrame(tick)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [cv, spec])
}

/** Frequency bars + waveform line in the info panel. */
export default function Visualizer({ spec }: { spec: Spectrum }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const still = useRef(false)
  useEffect(() => {
    still.current = reducedMotion()
  }, [])
  useCanvasLoop(cv, spec, (cx, c, f, now) => {
    const W = c.width
    const Hh = c.height
    cx.clearRect(0, 0, W, Hh)
    const n = 48
    for (let i = 0; i < n; i++) {
      const v = f.live ? f.freq[Math.floor((i * f.freq.length) / n / 1.4)] / 255 : 0.04
      const h = Math.max(4, v * Hh * 0.8)
      cx.fillStyle = i % 2 ? '#f0a0b8' : '#e48aa0'
      cx.beginPath()
      cx.roundRect(i * (W / n) + 2, Hh - h - 10, W / n - 4, h, 4)
      cx.fill()
    }
    cx.strokeStyle = '#c41428'
    cx.lineWidth = 3
    cx.beginPath()
    for (let i = 0; i < W; i += 2) {
      const v = f.live ? (f.wave[Math.floor((i * f.wave.length) / W)] - 128) / 128 : still.current ? 0 : Math.sin(i / 30 + now / 400) * 0.02
      const y = Hh * 0.4 + v * Hh * 0.35
      if (i) cx.lineTo(i, y)
      else cx.moveTo(i, y)
    }
    cx.stroke()
  })
  return <canvas id="viz" width={640} height={260} ref={cv} />
}

/**
 * The ring around the record: radial bars that breathe with the spectrum and a shock ring on every kick.
 * Lives inside the platter (behind the vinyl), so only the part outside the record shows.
 */
export function RecordAura({ spec }: { spec: Spectrum }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const st = useRef({ ratio: 0.7, flash: 0, still: false, sm: new Float32Array(72) })
  useEffect(() => {
    const c = cv.current
    const p = c?.parentElement
    st.current.still = reducedMotion()
    if (!c || !p) return
    // how big the platter is inside the canvas (the canvas overhangs it by a CSS inset)
    const ro = new ResizeObserver(() => {
      if (c.offsetWidth) st.current.ratio = p.offsetWidth / c.offsetWidth
    })
    ro.observe(c)
    return () => ro.disconnect()
  }, [])
  useCanvasLoop(cv, spec, (cx, c, f) => {
    const s = st.current
    const W = c.width
    const R = W / 2
    const r0 = R * s.ratio + 6
    const room = R - r0 - 4
    cx.clearRect(0, 0, W, W)
    const N = s.sm.length
    const half = N / 2
    if (f.beat && !s.still) s.flash = 1
    // bars: mirrored so the ring is symmetric, smoothed so it reads as breathing, not flicker
    cx.lineCap = 'round'
    cx.lineWidth = Math.max(3, (Math.PI * 2 * r0) / N - 5)
    for (let i = 0; i < N; i++) {
      const k = i < half ? i : N - 1 - i
      const target = f.live ? f.freq[Math.floor((k / half) * f.freq.length * 0.6)] / 255 : 0
      s.sm[i] += (target - s.sm[i]) * (s.still ? 0.08 : 0.35)
      const v = s.sm[i]
      const len = 3 + v * room * 0.9
      const ang = (i / N) * Math.PI * 2 - Math.PI / 2
      const cs = Math.cos(ang)
      const sn = Math.sin(ang)
      cx.strokeStyle = `rgba(240,160,184,${(0.18 + v * 0.75).toFixed(3)})`
      cx.beginPath()
      cx.moveTo(R + cs * r0, R + sn * r0)
      cx.lineTo(R + cs * (r0 + len), R + sn * (r0 + len))
      cx.stroke()
    }
    // shock ring on the kick
    if (s.flash > 0.02) {
      cx.strokeStyle = `rgba(253,232,239,${(s.flash * 0.55).toFixed(3)})`
      cx.lineWidth = 2
      cx.beginPath()
      cx.arc(R, R, r0 + (1 - s.flash) * room, 0, Math.PI * 2)
      cx.stroke()
      s.flash *= 0.88
    }
  })
  return <canvas className="aura" width={600} height={600} ref={cv} aria-hidden="true" />
}
