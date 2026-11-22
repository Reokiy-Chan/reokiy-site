'use client'
import { useEffect, useRef } from 'react'
import { reducedMotion, wait } from '../lib/motion'
import '../styles/sections/breakers.css'

const IDLE_MS = 9000
const off = () => reducedMotion() || innerWidth < 768

/** Page-wide mascot gags: idle knock on the screen, and a one-time swing off the nav on entering #collabs. */
export default function RhythmBreakers() {
  const knockRef = useRef<HTMLDivElement>(null)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const kn = knockRef.current
    const host = root.current
    if (!kn || !host) return
    let dead = false
    let idleT: ReturnType<typeof setTimeout> | undefined
    let hung = false

    const blocked = () =>
      document.body.classList.contains('locked') ||
      !!document.getElementById('gate') ||
      !!document.querySelector('dialog[open]')

    const knock = async () => {
      if (off() || blocked()) return resetIdle()
      kn.classList.add('on')
      for (let i = 0; i < 2; i++) {
        await wait(550)
        if (dead || !kn.classList.contains('on')) return
        document.body.animate(
          [{ transform: 'none' }, { transform: 'translate(-7px,4px)' }, { transform: 'translate(6px,-3px)' }, { transform: 'none' }],
          { duration: 160, iterations: 2 },
        )
        kn.querySelectorAll<HTMLElement>('.tap').forEach((t) => {
          t.style.animation = 'none'
          void t.offsetWidth
          t.style.animation = ''
        })
      }
    }
    function resetIdle() {
      clearTimeout(idleT)
      if (dead) return
      idleT = setTimeout(knock, IDLE_MS)
    }
    const onInput = () => {
      kn.classList.remove('on')
      resetIdle()
    }
    const evs = ['pointermove', 'pointerdown', 'wheel', 'keydown', 'touchstart', 'scroll'] as const
    evs.forEach((e) => addEventListener(e, onInput, { passive: true }))
    const onResize = () => {
      if (off()) kn.classList.remove('on')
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
      evs.forEach((e) => removeEventListener(e, onInput))
      removeEventListener('resize', onResize)
      io.disconnect()
      host.querySelectorAll('.hang').forEach((n) => n.remove())
    }
  }, [])

  return (
    <div id="breakers" ref={root}>
      <div className="knock" ref={knockRef} aria-hidden="true">
        <div className="who m" style={{ position: 'absolute' }}>
          <div className="body" style={{ '--w': '220px', '--h': '400px', backgroundColor: 'rgba(254,240,244,.6)' } as React.CSSProperties}>
            3D mascot<br />(huge, close-up)
          </div>
        </div>
        <i className="tap" style={{ left: '44%', top: '40%' }} />
        <i className="tap" style={{ left: '52%', top: '46%', animationDelay: '.25s' }} />
        <span className="say glass">hellooo? still there??</span>
      </div>
    </div>
  )
}
