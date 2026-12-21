'use client'
import { useEffect, useRef } from 'react'
import { reducedMotion, wait } from '../lib/motion'
import { getPose, inLab, setPose, setTwinPose } from '../mascot/director'
import { gagOff, gagPose } from '../mascot/flags'
import { currentSay, hush, say } from '../mascot/bubble'
import MascotSlot from './MascotSlot'

const IDLE_MS = 9000
const KNOCK_LINE = 'hellooo? still there??'
const off = () => reducedMotion() || innerWidth < 768

/** Page-wide mascot gags: idle knock on the screen, and a one-time swing off the nav on entering #collabs. */
export default function RhythmBreakers() {
  const knockRef = useRef<HTMLElement | null>(null)
  const nvRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    // the slot registers in its own effect; it is in the DOM by now
    const kn = knockRef.current ?? document.getElementById('kn')
    const nv = nvRef.current ?? document.getElementById('nv')
    if (!kn || !nv) return
    let dead = false
    let idleT: ReturnType<typeof setTimeout> | undefined
    let hung = false

    const blocked = () =>
      document.body.classList.contains('locked') ||
      !!document.getElementById('gate') ||
      'heroRun' in document.body.dataset ||
      'show' in document.body.dataset || // any other section in the middle of an act
      !!document.querySelector('#pfhang:not([data-away])') || // the profile menu is open: she is busy hanging from it
      document.body.hasAttribute('data-rafbusy') ||
      !!document.querySelector('dialog[open]')
    // she is only worth knocking with when the 3D mascot is up and not mid-flight
    const travelling = () => !!document.getElementById('mascot3d')?.hasAttribute('data-trav')
    const has3d = () => !!document.querySelector('.m.has-3d')

    let tok = 0 // bumped by every abort: a knock in flight checks it after each await
    let knocking = false
    let held = false
    let rise: Animation | null = null
    // her twin knocks (data-twin slot): she herself stays in her section. The twin sinks back below the edge.
    const up = () => {
      knocking = false
      if (!document.querySelector('#pfhang:not([data-away])')) setTwinPose('idle') // not while the profile menu has her hanging
      if (currentSay() === KNOCK_LINE) hush()
      rise?.cancel()
      if (kn.hasAttribute('data-away') || !kn.classList.contains('has-3d') || reducedMotion()) return kn.setAttribute('data-away', '')
      const sink = kn.animate([{ transform: 'none' }, { transform: 'translateY(110%)' }], { duration: 320, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' })
      sink.finished.then(() => {
        if (knocking) return // a new knock already took the slot
        kn.setAttribute('data-away', '')
        sink.cancel()
      }, () => {})
    }
    const knock = async () => {
      if (off() || !has3d()) return resetIdle()
      if (blocked() || travelling()) { held = true; return retry() } // waits for a show, a popup or a flight to finish...
      if (held) { held = false; return resetIdle() } // ...and then a full quiet spell: she used to knock right on top of the ending
      const my = ++tok
      const stop = () => dead || my !== tok
      knocking = true
      kn.getAnimations().forEach((a) => a.cancel())
      // the twin pops up from the bottom edge (the stage draws her as soon as the slot is open)
      rise = kn.animate([{ transform: 'translateY(110%)' }, { transform: 'none' }], { duration: 600, easing: 'cubic-bezier(.34,1.56,.64,1)' })
      kn.removeAttribute('data-away')
      await new Promise<void>((res) => {
        const t = setTimeout(res, 2500)
        kn.addEventListener('mascot:landed', () => { clearTimeout(t); res() }, { once: true })
      })
      if (stop()) return
      // the twin is not built yet (or no second WebGL context): skip this time, try again on the next idle
      if (!kn.classList.contains('has-3d') || gagOff('gag:knock')) { up(); resetIdle(); return }
      setTwinPose('knockScreen')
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
      // two bursts of knocking, then she leaves: the twin used to stay glued over the title until you moved
      await wait(1400)
      if (!stop()) up()
    }
    function retry() {
      clearTimeout(idleT)
      if (dead || inLab()) return
      idleT = setTimeout(knock, 600)
    }
    function resetIdle() {
      clearTimeout(idleT)
      if (dead || inLab()) return // in the /lab/anim preview the knock only runs when triggered by hand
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
    // a section's own show (raffles draw...) starts: the knock steps aside instead of covering it
    const onBusy = () => { if (knocking) { tok++; up() } }
    addEventListener('rk:busy', onBusy)
    resetIdle()
    const ch = process.env.NODE_ENV !== 'production' && typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('animlab') : null
    // dev only: the studio (/lab/anim > Lugares > Gags) fires these by hand; 'navswing' is wired below (labHang)
    const labHang: { run?: () => void } = {}
    if (ch) ch.onmessage = (e) => { const g = (e.data as { gag?: string } | null)?.gag; if (g === 'knock') knock(); else if (g === 'navswing') labHang.run?.() }

    // nav swing: she hangs from the menu in the overlay slot #nv, the nav bends under her, then she drops to #cm
    let htok = 0
    let hanging = false
    let hprev: ReturnType<typeof getPose> = 'idle'
    let navAnims: Animation[] = []
    let hy = 0
    const hend = () => {
      hanging = false
      nv.setAttribute('data-away', '')
      navAnims.forEach((a) => a.cancel())
      navAnims = []
      const p = getPose()
      if (p === 'hangNav' || p === 'dropFall') setPose(hprev)
    }
    const hang = async () => {
      const nav = document.getElementById('nav')
      if (!nav || off() || !has3d()) return
      const my = ++htok
      const stop = () => dead || my !== htok
      hprev = getPose()
      hanging = true
      hy = scrollY
      nv.removeAttribute('data-away')
      await new Promise<void>((res) => {
        const t = setTimeout(res, 2500)
        nv.addEventListener('mascot:landed', () => { clearTimeout(t); res() }, { once: true })
      })
      if (stop()) return
      if (!nv.classList.contains('has-3d')) return hend()
      gagPose('gag:navswing', 'hangNav')
      const back = 'cubic-bezier(.34,1.56,.64,1)'
      navAnims.push(nav.animate([{ transform: 'none' }, { transform: 'translateY(14px) rotate(4deg)' }], { duration: 500, easing: back, fill: 'forwards' }))
      await wait(2000)
      if (stop()) return
      navAnims.push(nav.animate(
        [{ transform: 'translateY(14px) rotate(4deg)' }, { transform: 'translateY(-10px) rotate(-3deg)' }, { transform: 'none' }],
        { duration: 600, easing: back, fill: 'forwards' },
      ))
      gagPose('gag:navswing', 'dropFall')
      await wait(650)
      if (stop()) return
      hend() // the slot goes away: the stage sends her down to #cm
    }
    const hAbort = () => {
      if (!hanging) return
      htok++
      hend()
    }
    const onHInput = (e: Event) => {
      if (e.type === 'scroll' && Math.abs(scrollY - hy) < 500) return // the scroll that brought her here
      hAbort()
    }
    const hevs = ['wheel', 'keydown', 'touchstart', 'pointerdown', 'scroll'] as const
    hevs.forEach((e) => addEventListener(e, onHInput, { passive: true }))
    const onHResize = () => { if (off()) hAbort() }
    addEventListener('resize', onHResize)

    const target = document.getElementById('collabs')
    const io = new IntersectionObserver(
      (es) => {
        if (!es[0].isIntersecting || hung || off() || blocked() || knocking) return
        hung = true
        void hang()
      },
      { threshold: 0.05 },
    )
    if (target) io.observe(target)
    labHang.run = () => { if (hanging || blocked()) return; hung = true; void hang() }

    return () => {
      ch?.close()
      dead = true
      clearTimeout(idleT)
      if (knocking) up()
      evs.forEach((e) => removeEventListener(e, onInput))
      removeEventListener('resize', onResize)
      removeEventListener('rk:busy', onBusy)
      io.disconnect()
      htok++
      if (hanging) hend()
      hevs.forEach((e) => removeEventListener(e, onHInput))
      removeEventListener('resize', onHResize)
    }
  }, [])

  return (
    <div id="breakers">
      <MascotSlot id="nv" w={280} h={470} shot="full" overlay away slotRef={nvRef} label="3D mascot (hanging)" caption="Swings from the menu!" className="nv" />
      <MascotSlot id="kn" w={540} h={540} shot="face" overlay twin away slotRef={knockRef} label="3D mascot (close-up)" className="kn" />
    </div>
  )
}
