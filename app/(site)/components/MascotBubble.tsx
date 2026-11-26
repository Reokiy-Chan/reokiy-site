'use client'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { onSay, type Bubble } from '../mascot/bubble'
import { mascotOn, onMascotOn } from '../mascot/presence'
import '../styles/mascot-bubble.css'

const MARGIN = 16
const GAP = 10

/** The mascot's speech bubble, drawn above whichever slot the stage is showing her in. */
export default function MascotBubble() {
  const [b, setB] = useState<Bubble>(null)
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [on, setOn] = useState(false)
  const el = useRef<HTMLDivElement>(null)

  useEffect(() => onSay(setB), [])
  useEffect(() => {
    setOn(mascotOn())
    return onMascotOn(setOn)
  }, [])

  useEffect(() => {
    if (b && on) {
      setText(b.text)
      setOpen(true)
      return
    }
    setOpen(false)
    const t = window.setTimeout(() => setText(''), 220) // keep the words while it fades out
    return () => clearTimeout(t)
  }, [b, on])

  useLayoutEffect(() => {
    const bub = el.current
    if (!bub || !open) return
    const place = () => {
      const slot = (document.querySelector<HTMLElement>('.has-3d[data-twin]') ?? document.querySelector<HTMLElement>('.has-3d'))  // the twin speaks while she is out
      const dialog = document.querySelector('dialog[open]')
      if (!slot || dialog) {
        bub.style.visibility = 'hidden'
        return
      }
      const r = slot.getBoundingClientRect()
      const w = bub.offsetWidth
      const h = bub.offsetHeight
      const x = Math.min(Math.max(r.left + r.width / 2 - w / 2, MARGIN), innerWidth - w - MARGIN)
      const y = Math.min(Math.max(r.top - h - GAP, MARGIN), innerHeight - h - MARGIN)
      bub.style.visibility = 'visible'
      bub.style.transform = `translate(${x}px,${y}px)`
      bub.style.setProperty('--tail', `${Math.min(Math.max(r.left + r.width / 2 - x, 18), w - 18)}px`)
    }
    place()
    let raf = 0
    const loop = () => {
      place()
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [open, text])

  return (
    <div id="mbubblew" aria-live="polite" role="status">
      {text && on && (
        <div id="mbubble" ref={el} className={open ? 'on' : ''}>
          <span>{text}</span>
        </div>
      )}
    </div>
  )
}
