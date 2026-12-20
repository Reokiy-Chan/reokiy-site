'use client'
import { useEffect } from 'react'
import { onScrollSpeed, FAST } from '../lib/scrollSpeed'
import { say } from '../mascot/bubble'
import { getPose, setPose } from '../mascot/director'
import { gagPose } from '../mascot/flags'

const LINES = ['whoa, slow down!', 'hey! i can’t keep up!', 'there’s no fire, i promise', 'scroll like you mean it. gently.']

/** The "slow down" gag: a second of flying through the page and she holds up the sign and scolds. Max 3 times a visit, never twice within 25 s. */
export default function ScrollScold() {
  useEffect(() => {
    if (!matchMedia('(min-width:768px)').matches) return
    let last = 0, n = 0, restore: ReturnType<typeof setTimeout> | undefined
    const stop = onScrollSpeed((speed, sustained) => {
      if (speed < FAST || sustained < 900) return
      const now = Date.now()
      if (n >= 3 || now - last < 25000) return
      if (document.documentElement.dataset.frozen || document.body.classList.contains('locked')) return
      const head = (window as unknown as { __mascot?: { headPx?: () => { x: number; y: number } | null } }).__mascot?.headPx?.()
      if (!head || head.y < 0 || head.y > innerHeight) return // she is not on screen right now: the bubble would float over the nav; wait for the next burst
      last = now; n++
      say(LINES[(n - 1) % LINES.length], { ms: 2800 })
      gagPose('gag:slowdown', 'leanSign')
      clearTimeout(restore)
      restore = setTimeout(() => { if (getPose() === 'leanSign') setPose('idle') }, 2800)
    })
    return () => { stop(); clearTimeout(restore) }
  }, [])
  return null
}
