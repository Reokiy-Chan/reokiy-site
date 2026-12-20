'use client'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { hush, say } from '../mascot/bubble'
import { getPose, type Pose } from '../mascot/director'
import { gagPose } from '../mascot/flags'
import { claim, clearCross, glidePassed, heldBySticky, isHolder, mascotOn, noteCross, onMascotOn, unclaim } from '../mascot/presence'
import { isSleepy, markTrip } from '../mascot/trip'
import { forced } from '../mascot/variant'
import { isGliding, wait } from './motion'

type Id = 'commissions' | 'raffles' | 'links'
type Opts = { exitTo?: 'left' | 'right' | 'down'; exitPose?: Pose; line?: () => string | null }

const EXIT = { left: '-60vw 0', right: '60vw 0', down: '0 80vh' } as const
const STEPS = Array.from({ length: 21 }, (_, i) => i / 20)

/** How long each arrival pose plays before she settles to idle. */
const HOLD: Partial<Record<Pose, number>> = { yawnArrive: 2500, rideIn: 2000, outOfBreath: 2000, runSkid: 1500, dropSquash: 1000 }

/** The arrival run is re-rolled on every entry, never the same twice in a row per section. */
const lastArrival = new Map<string, number>()
function pickArrival(id: string): number {
  const f = forced('arrive-' + id)
  let v = f !== null ? f % 3 : Math.floor(Math.random() * 3)
  const last = lastArrival.get(id)
  if (f === null && v === last) v = (v + 1 + Math.floor(Math.random() * 2)) % 3
  lastArrival.set(id, v)
  return v
}

/** She travels to a section when it is half on screen and leaves when it scrolls away. `cancel` aborts when she leaves. */
export function useArrival(sectionId: Id, slot: RefObject<HTMLElement | null>, opts?: Opts): { here: boolean; cancel: AbortSignal | null } {
  const [on, setOn] = useState(false)
  const [st, setSt] = useState<{ here: boolean; cancel: AbortSignal | null }>({ here: false, cancel: null })
  const o = useRef(opts)
  o.current = opts

  useEffect(() => {
    setOn(mascotOn())
    return onMascotOn(setOn)
  }, [])

  useEffect(() => {
    const sec = document.getElementById(sectionId)
    const el = slot.current
    if (!on || !sec || !el) {
      el?.removeAttribute('data-away')
      setSt((s) => (s.here || s.cancel ? { here: false, cancel: null } : s))
      return
    }
    let state: 'away' | 'waiting' | 'here' = 'away'
    let run = 0
    let timer = 0
    let ctrl: AbortController | null = null
    let moving: Animation[] = []
    const stopMoving = () => {
      moving.forEach((a) => a.cancel())
      moving = []
    }
    el.setAttribute('data-away', '')

    const hold = (p: Pose, my: number) => {
      gagPose('gag:arrival', p)
      wait((HOLD[p] ?? 1600) + 100).then(() => {
        if (my === run && isHolder(sectionId) && getPose() === p) gagPose('gag:arrival', 'idle')
      })
    }

    const arrive = (gliding: boolean) => {
      state = 'waiting'
      noteCross(sectionId, gliding)
      const my = ++run
      timer = window.setTimeout(async () => {
        while (isGliding() && my === run) await wait(80)
        if (my !== run) return
        const sleepy = sectionId === 'links' && isSleepy()
        if (sleepy) {
          await wait(4000)
          if (my !== run) return
        }
        // the footer has her in bed: stay away (the next scroll tick re-tries once she leaves it)
        if (heldBySticky()) {
          state = 'away'
          return
        }
        const passed = glidePassed(sectionId)
        clearCross()
        state = 'here'
        claim(sectionId, () => state === 'here' && leave())
        ctrl = new AbortController()
        setSt({ here: true, cancel: ctrl.signal })
        stopMoving()
        const v = pickArrival(sectionId)
        const kf: Keyframe[][] = [
          [{ translate: '-60vw 0' }, { translate: '2vw 0', offset: 0.7 }, { translate: '0 0' }],
          [{ translate: '0 -80vh', scale: '1' }, { translate: '0 0', scale: '1', offset: 0.7 }, { translate: '0 0', scale: '1.12 .88', offset: 0.82 }, { translate: '0 0', scale: '1' }],
          [{ translate: '60vw 0' }, { translate: '0 0' }],
        ]
        // composite add: a slot whose translate is driven by its section's script (raffles' scene) keeps that position under the flight, instead of snapping to 0 0 for its length and then jumping back
        moving = [el.animate(kf[v].map((k) => ({ ...k, composite: 'add' as const })), { duration: v === 2 ? 1100 : 900, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'backwards' })]
        el.removeAttribute('data-down')
        el.removeAttribute('data-chute')
        el.removeAttribute('data-away')
        window.dispatchEvent(new Event('scroll')) // wake the stage
        markTrip({ last: sectionId })
        const pose: Pose = sleepy ? 'yawnArrive' : passed ? 'outOfBreath' : (['runSkid', 'dropSquash', 'rideIn'] as const)[v]
        hold(pose, my)
        const text = passed ? 'wait up ♡' : (o.current?.line?.() ?? null)
        if (text) say(text)
      }, 600 + Math.random() * 600)
    }

    const leave = () => {
      const was = state
      state = 'away'
      clearTimeout(timer)
      const my = ++run
      ctrl?.abort()
      ctrl = null
      setSt({ here: false, cancel: null })
      if (was !== 'here') return
      if (isHolder(sectionId)) hush() // her line must not outlive her visit (no orphan bubble over the next section)
      stopMoving()
      const out: Pose = o.current?.exitPose ?? 'walkOff'
      if (isHolder(sectionId)) gagPose('gag:arrival', out)
      const a = el.animate([{ translate: '0 0', composite: 'add' }, { translate: EXIT[o.current?.exitTo ?? 'right'], composite: 'add' }], { duration: 450, easing: 'ease-in', fill: 'forwards' })
      moving = [a]
      a.finished.then(
        () => {
          if (my !== run) return
          el.setAttribute('data-away', '')
          a.cancel()
          if (isHolder(sectionId) && getPose() === out) gagPose('gag:arrival', 'idle')
        },
        () => {},
      )
    }

    const io = new IntersectionObserver(
      (es) => {
        const e = es[es.length - 1]
        const ref = Math.min(e.boundingClientRect.height, innerHeight) || 1
        const r = e.intersectionRect.height / ref
        if (state === 'away' && r >= 0.5) arrive(isGliding())
        else if (state !== 'away' && r < 0.15) leave()
      },
      { threshold: STEPS },
    )
    io.observe(sec)
    return () => {
      io.disconnect()
      clearTimeout(timer)
      run++
      ctrl?.abort()
      stopMoving()
      el.removeAttribute('data-away')
      unclaim(sectionId)
    }
  }, [on, sectionId, slot])

  return st
}
