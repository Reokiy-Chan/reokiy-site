'use client'
// "touch her" spots: headpats, pokes, a different reaction every time.
import { useState } from 'react'
import { setPose, say, type Pose } from './kit'
import './scenes.css'

const PATS: { pose: Pose; line: string }[] = [
  { pose: 'rubHead', line: 'hehe, headpats ♡' },
  { pose: 'blush', line: 'h-hey!' },
  { pose: 'boopBack', line: 'boop back!' },
  { pose: 'cheekyCover', line: 'stop it~' },
  { pose: 'flail', line: 'okay okay i’m awake' },
]
export function Pat({ className }: { className: string }) {
  const [n, setN] = useState(0)
  const [hearts, setHearts] = useState<{ id: number; x: number; y: number }[]>([])
  const pat = (e: React.MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const r0 = PATS[n % PATS.length]
    setPose(r0.pose)
    say(n >= 9 ? `${n + 1} headpats… she’s melting` : r0.line)
    setN((v) => v + 1)
    const id = Date.now()
    setHearts((h) => [...h.slice(-6), { id, x: e.clientX - r.left, y: e.clientY - r.top }])
  }
  return (
    <button className={`pat ${className}`} onClick={pat} aria-label="give her a headpat">
      {hearts.map((h) => <i key={h.id} style={{ left: h.x, top: h.y }}>♡</i>)}
    </button>
  )
}
