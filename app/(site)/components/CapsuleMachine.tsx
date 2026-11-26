'use client'
import { useEffect, useImperativeHandle, useRef, type KeyboardEvent, type Ref, type RefObject } from 'react'
import { CAPSULE_COLORS } from '../content/raffles'
import { anim, confetti, reducedMotion, wait } from '../lib/motion'

export interface MachineHandle {
  /**
   * Turn the crank. With an entry number (popup entry) the count was already bumped by the caller.
   * Resolves as soon as the capsule has dropped, with its element (null when nothing dropped: shake gag,
   * reduced motion, busy). A caller that sets `el.dataset.keep` takes it over and must remove it itself.
   */
  crank(entryNumber?: number): Promise<HTMLElement | null>
}

interface Cap {
  el: HTMLElement
  color: string
  x: number
  y: number
  vx: number
  vy: number
  a: number
}

interface Props {
  /** The #raffles section: ticket, chute capsule and spilled capsules are laid out in its coordinates. */
  host: RefObject<HTMLElement | null>
  entries: number
  onEntries: (n: number) => void
  onCaption: (text: string) => void
  ref?: Ref<MachineHandle>
}

const R = 27
const small = () => !matchMedia('(min-width:768px)').matches

/** One physics tick (light gravity .28 and a little air drag, bouncy dome wall, bounce off the dome wall, pairwise capsule collisions). */
function tick(caps: Cap[], W: number) {
  const C = W / 2
  const Rc = C - 4 - R
  caps.forEach((p) => {
    p.vy += 0.28
    p.x += p.vx
    p.y += p.vy
    p.vx *= 0.99
    p.vy *= 0.992
    const dx = p.x - C
    const dy = p.y - C
    const d = Math.hypot(dx, dy)
    if (d > Rc) {
      const nx = dx / d
      const ny = dy / d
      p.x = C + nx * Rc
      p.y = C + ny * Rc
      const vn = p.vx * nx + p.vy * ny
      if (vn > 0) {
        p.vx -= 1.75 * vn * nx
        p.vy -= 1.75 * vn * ny
        p.vx *= 0.985
      }
    }
    p.a += p.vx * 0.04
  })
  for (let i = 0; i < caps.length; i++)
    for (let j = i + 1; j < caps.length; j++) {
      const a = caps[i]
      const b = caps[j]
      const dx = b.x - a.x
      const dy = b.y - a.y
      const d = Math.hypot(dx, dy) || 1
      if (d < 2 * R) {
        const o = (2 * R - d) / 2
        const nx = dx / d
        const ny = dy / d
        a.x -= nx * o
        a.y -= ny * o
        b.x += nx * o
        b.y += ny * o
        const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
        if (rv < 0) {
          const im = -rv * 0.95
          a.vx -= im * nx
          a.vy -= im * ny
          b.vx += im * nx
          b.vy += im * ny
        }
      }
    }
}

const paint = (caps: Cap[]) => caps.forEach((p) => (p.el.style.transform = `translate(${p.x - R}px,${p.y - R}px) rotate(${p.a}rad)`))

export default function CapsuleMachine({ host, entries, onEntries, onCaption, ref }: Props) {
  const mach = useRef<HTMLDivElement>(null)
  const dome = useRef<HTMLDivElement>(null)
  const chute = useRef<HTMLSpanElement>(null)
  const crankEl = useRef<HTMLSpanElement>(null)
  const caps = useRef<Cap[]>([])
  const visible = useRef(false)
  const raf = useRef(0)
  const turns = useRef(0)
  const busy = useRef(false)
  const alive = useRef(true)
  const fx = useRef(new Set<HTMLElement>())
  const entriesRef = useRef(entries)
  const cb = useRef({ onEntries, onCaption })
  entriesRef.current = entries
  cb.current = { onEntries, onCaption }

  const kick = (f: number) =>
    caps.current.forEach((p) => {
      p.vx += (Math.random() - 0.5) * f
      p.vy -= Math.random() * f
    })

  const fill = (n = 14) => {
    const d = dome.current
    if (!d) return
    caps.current.forEach((c) => c.el.remove())
    caps.current = []
    const W = d.clientWidth
    for (let k = 0; k < n; k++) {
      const el = document.createElement('i')
      el.className = 'cp'
      const color = CAPSULE_COLORS[k % 6]
      el.style.setProperty('--cc', color)
      d.appendChild(el)
      caps.current.push({ el, color, x: W / 2 + (Math.random() - 0.5) * W * 0.5, y: W * 0.25 + Math.random() * W * 0.4, vx: 0, vy: 0, a: Math.random() * 6 })
    }
    // Reduced motion: no physics, the capsules just rest at the bottom of the dome.
    if (reducedMotion()) {
      for (let i = 0; i < 400; i++) tick(caps.current, W)
      caps.current.forEach((p) => {
        p.vx = p.vy = 0
      })
    }
    paint(caps.current)
  }

  // Physics only while the section is on screen; resting capsules are painted once.
  useEffect(() => {
    alive.current = true
    fill()
    const section = host.current
    const loop = () => {
      if (!visible.current || !dome.current) {
        raf.current = 0
        return
      }
      tick(caps.current, dome.current.clientWidth)
      paint(caps.current)
      raf.current = requestAnimationFrame(loop)
    }
    const io = new IntersectionObserver(
      (es) => {
        visible.current = es[0].isIntersecting
        if (visible.current && !raf.current && !reducedMotion()) raf.current = requestAnimationFrame(loop)
      },
      { threshold: 0 },
    )
    if (section) io.observe(section)
    const nodes = fx.current
    return () => {
      alive.current = false
      io.disconnect()
      cancelAnimationFrame(raf.current)
      raf.current = 0
      nodes.forEach((n) => n.remove())
      nodes.clear()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const add = <T extends HTMLElement>(el: T): T => {
    host.current?.appendChild(el)
    fx.current.add(el)
    return el
  }
  const drop = (el: HTMLElement) => {
    el.remove()
    fx.current.delete(el)
  }

  const shakeGag = async () => {
    const RF = host.current
    const dm = dome.current
    const M = mach.current
    if (!RF || !dm || !M) return
    const { onCaption: say } = cb.current
    say('Impatient. Hugs the machine and SHAKES it.')
    M.classList.remove('shake')
    void M.offsetWidth
    M.classList.add('shake')
    for (let k = 0; k < 6; k++) {
      kick(26)
      await wait(200)
    }
    if (!alive.current) return
    const sr = RF.getBoundingClientRect()
    const dr = dm.getBoundingClientRect()
    const floor = sr.height - 60
    say('The dome pops open. Capsules EVERYWHERE.')
    caps.current.splice(0, 9).forEach((p) => {
      const s = add(document.createElement('i'))
      s.className = 'spill'
      s.style.setProperty('--cc', p.color)
      p.el.remove()
      const q = { x: dr.left - sr.left + p.x - 27, y: dr.top - sr.top + p.y - 27 - dr.height * 0.4, vx: (Math.random() - 0.75) * 16, vy: -8 - Math.random() * 10, a: 0 }
      const t0 = performance.now()
      const f = (now: number) => {
        if (!alive.current) return
        q.vy += 0.38
        q.x += q.vx
        q.y += q.vy
        q.a += q.vx * 0.05
        if (q.y > floor) {
          q.y = floor
          q.vy *= -0.68
          q.vx *= 0.92
        }
        if (q.x < 0) {
          q.x = 0
          q.vx *= -0.7
        }
        if (q.x > sr.width - 54) {
          q.x = sr.width - 54
          q.vx *= -0.7
        }
        s.style.transform = `translate(${q.x}px,${q.y}px) rotate(${q.a}rad)`
        if (now - t0 < 5200) requestAnimationFrame(f)
        else s.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400 }).finished.then(() => drop(s), () => drop(s))
      }
      f(t0)
    })
    await wait(1400)
    say('Freezes. Slowly backs away, whistling.')
    await wait(4400)
    if (!alive.current) return
    fill()
    say('Someone refilled it. She is not allowed near the crank now.')
  }

  const crank = (given?: number): Promise<HTMLElement | null> =>
    new Promise((resolve) => {
      void run(given, resolve).catch(() => {}).finally(() => resolve(null))
    })

  const run = async (given: number | undefined, landed: (o: HTMLElement | null) => void) => {
    const RF = host.current
    const cr = crankEl.current
    const ch = chute.current
    if (busy.current || !RF || !cr || !ch) return
    busy.current = true
    try {
      const calm = reducedMotion()
      const say = (t: string) => cb.current.onCaption(t)
      turns.current++
      cr.classList.remove('turn')
      void cr.offsetWidth
      cr.classList.add('turn')
      if (!calm) kick(14)
      // The shake gag needs the mascot: not on small screens, not with reduced motion.
      if (turns.current % 3 === 0 && !calm && !small()) {
        landed(null)
        await shakeGag()
        return
      }
      say('Bounces on her toes, watching the chute.')
      if (!calm) await wait(800)
      if (!alive.current) return
      const sr = RF.getBoundingClientRect()
      const cb2 = ch.getBoundingClientRect()
      const x0 = cb2.left - sr.left + 13
      const y0 = cb2.top - sr.top + 4
      const cc = CAPSULE_COLORS[(Math.random() * 6) | 0]
      let o: HTMLElement | null = null
      if (!calm) {
        o = add(document.createElement('div'))
        o.className = 'out'
        o.style.setProperty('--cc', cc)
        o.style.left = x0 + 'px'
        o.style.top = y0 + 'px'
        o.append(document.createElement('i'), document.createElement('i'))
        await anim(
          o,
          [
            { transform: 'none' },
            { transform: 'translate(-90px,40px) rotate(-200deg)', offset: 0.5 },
            { transform: 'translate(-200px,10px) rotate(-420deg)', offset: 0.75 },
            { transform: 'translate(-240px,-10px) rotate(-480deg)' },
          ],
          { duration: 1000, easing: 'ease-out' },
        )
        if (!alive.current) return
        landed(o)
        await wait(0) // a caller that takes the capsule over flags it meanwhile
        if (!alive.current) return
        const [t, b] = Array.from(o.children)
        if (!o.dataset.keep) {
          t.animate([{ transform: 'none' }, { transform: 'translate(-14px,-60px) rotate(-50deg)', opacity: 0 }], { duration: 600, fill: 'forwards', easing: 'cubic-bezier(.2,.8,.3,1)' })
          b.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, delay: 300, fill: 'forwards' })
        }
      }
      const n = given ?? entriesRef.current + 1
      const tk = add(document.createElement('div'))
      tk.className = 'ticket'
      const sm = document.createElement('small')
      sm.textContent = `entry #${n} · good luck`
      tk.append("You're in! ♡", sm)
      // desktop: the ticket pops out to the left of the chute; small screens centre it on the machine
      tk.style.left = small() ? Math.max(8, (sr.width - 260) / 2) + 'px' : x0 - 300 + 'px'
      tk.style.top = y0 - 90 + 'px'
      if (given == null) cb.current.onEntries(n)
      if (!calm) {
        confetti(RF, x0 - 220, y0)
        tk.animate([{ transform: 'scale(0) rotate(-20deg)' }, { transform: 'scale(1.15) rotate(4deg)' }, { transform: 'none' }], { duration: 600, easing: 'cubic-bezier(.34,1.56,.64,1)' })
      }
      say('Squeals. Claps. Spins once.')
      await wait(2600)
      if (!alive.current) return
      tk.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(-30px)' }], { duration: calm ? 120 : 400 }).finished.then(() => drop(tk), () => drop(tk))
      if (o) drop(o)
    } finally {
      busy.current = false
    }
  }

  useImperativeHandle(ref, () => ({ crank }))

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      void crank()
    }
  }

  return (
    <div className="mach" id="mach" ref={mach}>
      <div className="dome" id="dome" ref={dome} />
      <div className="mbody">
        <span className="chute" ref={chute} />
        <span className="cslot" style={{ marginLeft: 'auto', marginRight: 24 }} />
        <span className="crank" id="crank" ref={crankEl} title="turn me" role="button" tabIndex={0} aria-label="Turn the crank" onClick={() => void crank()} onKeyDown={onKey}>
          <i />
        </span>
      </div>
    </div>
  )
}
