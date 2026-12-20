'use client'
import { useEffect, useRef } from 'react'
import type { Personality } from '../content/family'

/** The little effect glyph each personality emits (the hanger has none). */
const FX: Record<Personality, string> = { sit: '♪', lie: 'z', fall: '✦ ✧ ✦', peek: '///', run: '!', hang: '' }

/**
 * Capsule placeholder for a 3D chibi. Positioned by its personality class against its host
 * (the info box for sit/fall/run/hang, the photo grid for lie/peek). Click = poke.
 * `mini` = the model slug of the open sheet: the stage then draws a 3D chibi of it inside the capsule (desktop, quality allowing)
 * and the capsule's CSS habit and poke keep moving it.
 */
export default function Chibi({ name, personality, mini, onPoke }: { name: string; personality: Personality; mini?: string; onPoke?: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const poke = (e: React.MouseEvent) => {
    e.stopPropagation()
    const c = root.current
    if (!c) return
    c.classList.remove('poke')
    void c.offsetWidth
    c.classList.add('poke')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => c.classList.remove('poke'), 2400)
    onPoke?.()
  }

  const body = (
    <div className="cb">
      mini
      <br />
      {name}
    </div>
  )
  return (
    <div ref={root} className={`chibi p-${personality}`} title="poke" onClick={poke} data-mini={mini}>
      <span className="fx">{FX[personality]}</span>
      {personality === 'run' ? <div className="trk">{body}</div> : body}
    </div>
  )
}
