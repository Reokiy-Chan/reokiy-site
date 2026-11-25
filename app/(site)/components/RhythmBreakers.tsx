'use client'
import { useEffect, useRef } from 'react'
import { reducedMotion, wait } from '../lib/motion'
import { getPose, setPose } from '../mascot/director'
import { currentSay, hush, say } from '../mascot/bubble'
import MascotSlot from './MascotSlot'
import '../styles/sections/breakers.css'

const IDLE_MS = 9000
const KNOCK_LINE = 'hellooo? still there??'
const off = () => reducedMotion() || innerWidth < 768

/** Page-wide mascot gags: idle knock on the screen, and a one-time swing off the nav on entering #collabs. */
export default function RhythmBreakers() {
  const knockRef = useRef<HTMLElement | null>(null)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const host = root.current
    // the slot registers in its own effect; it is in the DOM by now
    const kn = knockRef.current ?? document.getElementById('kn')
    if (!kn || !host) return
    let dead = false
    let idleT: ReturnType<typeof setTimeout> | undefined
    let hung = false

    const blocked = () =>
      document.body.classList.contains('locked') ||
      !!document.getElementById('gate') ||
      !!document.querySelector('dialog[open]')
    // she is only worth knocking with when the 3D mascot is up and not mid-flight
    const travelling = () => !!document.getElementById('mascot3d')?.hasAttribute('data-trav')
    const has3d = () => !!document.querySelector('.m.has-3d')

    let tok = 0 // bumped by every abort: a knock in flight checks it after each await
    let knocking = false
    let prev: ReturnType<typeof getPose> = 'idle' // the pose she had before knocking: give it back
    const up = () => {
      knocking = false
      kn.setAttribute('data-away', '')
      if (getPose() === 'knockScreen') setPose(prev)
      if (currentSay() === KNOCK_LINE) hush()
    }
    const knock = async () => {
      if (off() || !has3d()) return resetIdle()
      if (blocked() || travelling()) return retry() // waits for a popup or a flight to finish
      const my = ++tok
      const stop = () => dead || my !== tok
      prev = getPose() // before the flight: leaving her slot may reset it
      knocking = true
      kn.removeAttribute('data-away')
      // she rises from the bottom edge: the stage's travel lands her here
      await new Promise<void>((res) => {
        const t = setTimeout(res, 2500)
        kn.addEventListener('mascot:landed', () => { clearTimeout(t); res() }, { once: true })
      })
      if (stop()) return
      // never reached the slot (flight cancelled, no area): do not knock somewhere else
      if (!kn.classList.contains('has-3d')) { up(); resetIdle(); return }
      setPose('knockScreen')
      say(KNOCK_LINE, { ms: 3200 })
      for (let i = 0; i < 2; i++) {
        if (stop() || blocked()) return stop() ? undefined : up()
        await wait(550)
        if (stop() || blocked()) return stop() ? undefined : up()
        // main, not body: a transformed body would become the containing block of the fixed #kn
        document.querySelector('main')?.animate(
          [{ transform: 'none' }, { transform: 'translate(-7px,4px)' }, { transform: 'translate(6px,-3px)' }, { transform: 'none' }],
          { duration: 160, iterations: 2 },
        )
      }
    }
    function retry() {
      clearTimeout(idleT)
      if (dead) return
      idleT = setTimeout(knock, 600)
    }
    function resetIdle() {
      clearTimeout(idleT)
      if (dead) return
      idleT = setTimeout(knock, IDLE_MS)
    }
    const onInput = () => {
      if (knocking) {
        tok++
        up()
      }
      resetIdle()
    }
    const evs = ['pointermove', 'pointerdown', 'wheel', 'keydown', 'touchstart', 'scroll'] as const
    evs.forEach((e) => addEventListener(e, onInput, { passive: true }))
    const onResize = () => {
      if (off() && knocking) {
        tok++
        up()
      }
    }
    addEventListener('resize', onResize)
    resetIdle()

    const hang = async () => {
      const nav = document.getElementById('nav')
      if (!nav) return
      const mockup = new URLSearchParams(location.search).has('mockup')
      const h = document.createElement('div')
      h.className = 'hang'
      h.innerHTML = `<div class="m" style="position:static"><div class="body" style="--w:80px;--h:150px">mascot</div>${mockup ? '<div class="act">Swings from the menu!</div>' : ''}</div>`
      host.appendChild(h)
      const back = 'cubic-bezier(.34,1.56,.64,1)'
      h.animate([{ transform: 'translate(-50%,-240px)' }, { transform: 'translate(-50%,0)' }], { duration: 500, easing: back, fill: 'forwards' })
      nav.animate([{ transform: 'none' }, { transform: 'translateY(14px) rotate(4deg)' }], { duration: 500, easing: back, fill: 'forwards' })
      await wait(500)
      const sw = h.animate([{ rotate: '-18deg' }, { rotate: '18deg' }], { duration: 500, iterations: 3, direction: 'alternate', easing: 'ease-in-out', composite: 'add' })
      await wait(1500)
      sw.cancel()
      nav.animate(
        [{ transform: 'translateY(14px) rotate(4deg)' }, { transform: 'translateY(-10px) rotate(-3deg)' }, { transform: 'none' }],
        { duration: 600, easing: back, fill: 'forwards' },
      )
      try {
        await h.animate(
          [{ transform: 'translate(-50%,0) rotate(0)' }, { transform: 'translate(-50%,110vh) rotate(260deg)' }],
          { duration: 900, easing: 'cubic-bezier(.55,0,1,.45)', fill: 'forwards' },
        ).finished
      } catch {}
      h.remove()
    }

    const target = document.getElementById('collabs')
    const io = new IntersectionObserver(
      (es) => {
        if (!es[0].isIntersecting || hung || off() || blocked()) return
        hung = true
        void hang()
      },
      { threshold: 0.05 },
    )
    if (target) io.observe(target)

    return () => {
      dead = true
      clearTimeout(idleT)
      if (knocking) up()
      evs.forEach((e) => removeEventListener(e, onInput))
      removeEventListener('resize', onResize)
      io.disconnect()
      host.querySelectorAll('.hang').forEach((n) => n.remove())
    }
  }, [])

  return (
    <div id="breakers" ref={root}>
      <MascotSlot id="kn" w={540} h={540} shot="face" overlay away slotRef={knockRef} label="3D mascot (close-up)" className="kn" />
    </div>
  )
}
