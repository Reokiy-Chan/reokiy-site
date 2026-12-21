// #raffles · "the real draw + the warm-up show" on one plain stage with a single spotlight (simplified from
// docs/mockups/next2/raffles). TWO DIFFERENT THINGS, never mixed:
//  1. THE REAL DRAW (left, pink, calm): one way in (the join button, which opens the real Discord popup). Entries sit in a
//     sealed jar nobody can touch. The winner comes from the backend and is only animated here.
//  2. THE WARM-UP SHOW (right): crank, toys, warm-up round. Just for fun, no prize, toys are not entries and nothing
//     here can reach the jar.
// The one theatre gesture is the spotlight: it switches on when the section arrives, sits on the toy machine, and swings
// to the sealed jar for the real draw.
import { face } from '../motion'
import { mascotOn } from '../../mascot/presence'
import { bag, clamp, eBack, eIn, eInOut, eOut, freeKey, lerp, loop, pick, pilot, q, qa, rnd, sleep } from '../stageKit'

export type RaffleData = {
  none: boolean
  prize: string
  endsAt: number | null
  entries: number
  winners: { name: string; prize: string; month: string }[]
  joined: boolean
  entryNumber: number | null
}
export type RaffleHooks = { join: (from: HTMLElement) => void; redeem: (code: string, from: HTMLElement) => void; zero: () => void }
export type RaffleStage = { set: (d: RaffleData) => void; draw: (winner: string) => void; destroy: () => void }

type Body = { name: string; kind: 'real' | 'toy'; box: { x: number; y: number; R: number }; x: number; y: number; vx: number; vy: number; a: number; va: number; color: string; doodle: string; own: boolean; cheer: boolean; hidden: boolean; ret: boolean; s: number }

const TOY_COLORS = ['#e9c46a', '#f0a0b8', '#9b59b6', '#fde8ef', '#f8cdd9']
const JOKES: [string, string][] = [['a single sock', 'she does not know whose'], ['a note', 'it says: not yet ♡'], ['one (1) headpat voucher', 'expires never'], ['a tiny her keychain', 'not real. yet.'], ['a rubber duck', 'for unity debugging']]
const IDLE_CAPTION = 'cheek pressed to the toy dome, staring at the capsules'
const FLOOR = 640, HX = 1060
const JAR = { x: 500, y: 448, R: 84 }
const DOME = { x: 820, y: 272, R: 150 }
const CR = 21, G = 0.45, E = 0.55
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string)
const at = (n: string) => (n.startsWith('@') ? n : '@' + n)

export function mountRaffles(sec: HTMLElement, first: RaffleData, hooks: RaffleHooks): RaffleStage {
  const B = bag()
  let dead = false
  const later = (fn: () => void, ms: number) => B.later(() => !dead && fn(), ms)
  const $ = <T extends Element = HTMLElement>(s: string) => q<T>(sec, s)
  const scene = $('.scene'), stage = $('.stage'), shakeEl = $('.shake'), fx = $('.fx')
  const slot = $('#rm'), say = sec.querySelector<HTMLElement>('.say'), tip = $('.tip'), toastEl = $('.toast')
  const P0 = pilot(slot, { p: sec.querySelector('.say em'), t: sec.querySelector('.say span') })
  let S = 1, OX = 0, OY = 0
  let D = first
  const toStage = (e: PointerEvent | MouseEvent): [number, number] => {
    const r = scene.getBoundingClientRect()
    return [(e.clientX - r.left - OX) / S, (e.clientY - r.top - OY) / S]
  }

  /* ---------- tween engine (her placeholder; the 3D model rides the slot) ---------- */
  const H = { x: HX, y: FLOOR, r: 0, sx: 1, sy: 1 }
  type A = { t0: number; dur: number; fn: (t: number) => void; res: () => void; free: boolean }
  const anims = new Set<A>()
  const anim = (dur: number, fn: (t: number) => void, free = false) => new Promise<void>((res) => anims.add({ t0: performance.now(), dur, fn, res, free }))
  function cancelChoreo() {
    face(slot, 0)
    for (const a of anims)
      if (!a.free) {
        anims.delete(a)
        a.res()
      }
  }
  function tween(to: Partial<typeof H>, dur: number, ease = eInOut) {
    const from: Partial<typeof H> = {}
    const ks = Object.keys(to) as (keyof typeof H)[]
    ks.forEach((k) => (from[k] = H[k]))
    return anim(dur, (t) => {
      const e = ease(t)
      ks.forEach((k) => (H[k] = (from[k] as number) + ((to[k] as number) - (from[k] as number)) * e))
    })
  }
  function jump(x: number, y = FLOOR, h = 80, dur = 520) {
    const x0 = H.x, y0 = H.y, s = x >= x0 ? 1 : -1, wind = 130 // crouch first, then go
    if (Math.abs(x - x0) > 60) face(slot, s, 32)
    return anim(dur + wind, (t0) => {
      const c = Math.min(1, (t0 * (dur + wind)) / wind), t = clamp((t0 * (dur + wind) - wind) / dur)
      if (t >= 1) face(slot, 0)
      if (!t) {
        H.sy = 1 - 0.16 * c
        H.sx = 1 + 0.1 * c
        return
      }
      H.x = lerp(x0, x, eInOut(t))
      H.y = lerp(y0, y, t) - h * 4 * t * (1 - t)
      const a = Math.sin(Math.PI * t)
      H.sy = 1 + 0.15 * a - 0.16 * Math.max(0, 1 - t * 6)
      H.sx = 1 - 0.1 * a
      H.r = s * 8 * a
    })
  }
  // in 3D she turns to where she goes and really walks (the clip carries the bob); the capsule waddles as before
  function walk(x: number, dur: number, bob = 7) {
    const x0 = H.x, real = slot.classList.contains('has-3d') && Math.abs(x - x0) > 60, act = acting
    if (real) {
      P0.act('stroll', act[0])
      face(slot, x > x0 ? 1 : -1)
      bob = 0
    }
    return anim(dur, (t) => {
      H.x = lerp(x0, x, real ? lerp(t, eInOut(t), 0.4) : eInOut(t))
      H.y = FLOOR - Math.abs(Math.sin((t * dur) / 90)) * bob
      H.r = Math.sin((t * dur) / 90) * (bob / 2)
    }).then(() => {
      if (!real) return
      face(slot, 0)
      if (acting === act && !dead) P0.act(act[1], act[0])
    })
  }
  // the camera: looks at (x,y) of the stage from z times closer. Scale and translate on their own, so shake() keeps the transform
  const cam = { x: 640, y: 360, z: 1 }
  const floorEl = $('.floor')
  function camera(x: number, y: number, z: number, dur: number, ease = eInOut) {
    const c0 = { ...cam }
    return anim(dur, (t) => {
      const e = ease(t)
      cam.x = lerp(c0.x, x, e)
      cam.y = lerp(c0.y, y, e)
      cam.z = lerp(c0.z, z, e)
      const tx = 640 - cam.x * cam.z, ty = 360 - cam.y * cam.z, flat = z === 1 && t >= 1
      for (const el of [shakeEl, fx]) {
        el.style.translate = flat ? '' : `${tx}px ${ty}px`
        el.style.scale = flat ? '' : String(cam.z)
      }
      floorEl.style.translate = flat ? '' : `0 ${(FLOOR * cam.z + ty - FLOOR) * S}px`
    })
  }
  async function land(power = 8) {
    dust(H.x - 36, FLOOR)
    dust(H.x + 36, FLOOR)
    shake(power * 0.6, 280)
    await tween({ sy: 0.74, sx: 1.2, r: 0, y: FLOOR }, 90, eOut)
    await tween({ sy: 1.06, sx: 0.96 }, 140, eOut)
    await tween({ sy: 1, sx: 1 }, 240, eBack)
  }
  function shake(px = 8, dur = 300) {
    anim(dur, (t) => {
      const k = px * (1 - t)
      shakeEl.style.transform = t >= 1 ? '' : `translate(${rnd(-k, k)}px,${rnd(-k, k) * 0.6}px)`
    }, true)
  }
  let sayH = 40
  let acting: [string, string] = ['', 'idle_glass'] // what she is doing, to go back to it after a walk
  function sayIt(txt: string, pose: string) {
    acting = [txt, pose]
    P0.act(pose, txt)
    sayH = say?.offsetHeight ?? 40
  }
  function applyHer() {
    slot.style.translate = `${H.x - 70}px ${H.y - 270}px`
    slot.style.transform = `rotate(${H.r}deg) scale(${H.sx},${H.sy})`
    if (!say) return
    const w = say.offsetWidth, right = H.x + 60 + w < 1270
    const bx = right ? H.x + 56 : H.x - 56 - w, by = clamp(H.y - 270 * H.sy - sayH + 30, 8, 700)
    say.style.transform = `translate(${bx}px,${by}px)`
  }

  /* ---------- fx ---------- */
  const gone = (a: Animation, el: Element) => (a.onfinish = () => el.remove())
  function dust(x: number, y: number, n = 3) {
    for (let k = 0; k < n; k++) {
      const d = document.createElement('i')
      d.className = 'dst'
      d.style.left = x + 'px'
      d.style.top = y + 'px'
      fx.appendChild(d)
      const a = rnd(-0.6, 0.6) + (k - (n - 1) / 2) * 0.9
      gone(d.animate([{ transform: 'scale(.3)', opacity: 0.6 }, { transform: `translate(${Math.sin(a) * 46}px,${-12 - rnd(0, 18)}px) scale(1.8)`, opacity: 0 }], { duration: 800 + rnd(0, 300), easing: 'cubic-bezier(.16,1,.3,1)' }), d)
    }
  }
  function bang(x: number, y: number, txt: string, rot = rnd(-12, 12)) {
    const b = document.createElement('b')
    b.className = 'bang'
    b.textContent = txt
    b.style.left = x + 'px'
    b.style.top = y + 'px'
    fx.appendChild(b)
    gone(b.animate([{ transform: `translate(-50%,-50%) scale(.2) rotate(${rot}deg)`, opacity: 0 }, { transform: `translate(-50%,-50%) scale(1.25) rotate(${rot}deg)`, opacity: 1, offset: 0.25 }, { transform: `translate(-50%,-80%) scale(1) rotate(${rot}deg)`, opacity: 1, offset: 0.7 }, { transform: `translate(-50%,-120%) scale(.9) rotate(${rot}deg)`, opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.16,1,.3,1)' }), b)
  }
  function confetti(x: number, y: number, n = 40, ang = -Math.PI / 2, spread = 1.4, power = 1, cols = ['#f0a0b8', '#fde8ef', '#c41428', '#5c1028', '#e9c46a']) {
    for (let k = 0; k < n; k++) {
      const d = document.createElement('i')
      d.className = 'conf'
      d.style.cssText = `left:${x}px;top:${y}px;background:${cols[k % cols.length]}`
      fx.appendChild(d)
      const a = ang + rnd(-spread / 2, spread / 2), v = rnd(9, 19) * power, kf: Keyframe[] = [], spin = rnd(-900, 900)
      for (let t = 0; t <= 1.0001; t += 0.1) {
        const f = t * 70
        kf.push({ transform: `translate(${Math.cos(a) * v * f * (1 - t * 0.4)}px,${Math.sin(a) * v * f + 0.35 * f * f}px) rotate(${spin * t}deg) scaleX(${Math.cos(t * 12)})`, opacity: t > 0.85 ? 0 : 1 })
      }
      gone(d.animate(kf, { duration: 1600 + rnd(0, 700), easing: 'cubic-bezier(.2,.6,.4,1)' }), d)
    }
  }
  function glyph(x: number, y: number, ch: string, tx = x + rnd(-40, 40), ty = y - 180) {
    const g = document.createElement('b')
    g.className = 'glyph'
    g.textContent = ch
    g.style.left = x + 'px'
    g.style.top = y + 'px'
    fx.appendChild(g)
    gone(g.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.3)', opacity: 1, offset: 0.15 }, { transform: `translate(calc(-50% + ${tx - x}px),calc(-50% + ${ty - y}px)) scale(.8) rotate(${rnd(-30, 30)}deg)`, opacity: 0 }], { duration: 1300 + rnd(0, 400), easing: 'cubic-bezier(.3,.6,.4,1)' }), g)
  }
  let toastT = 0
  function toast(html: string, ms = 3000) {
    toastEl.innerHTML = html
    toastEl.classList.add('on')
    clearTimeout(toastT)
    toastT = window.setTimeout(() => toastEl.classList.remove('on'), ms)
  }
  B.add(() => clearTimeout(toastT))

  /* ---------- real draw column ---------- */
  const lastEl = $('.last'), joinBtn = $<HTMLButtonElement>('.join'), spot = $('.spot')
  // one line instead of the trophy shelf: the latest winner (or the empty promise)
  function renderTrophies(list = D.winners) {
    const w = list[0]
    lastEl.innerHTML = w ? `last winner · <b>${esc(at(w.name))}</b> · ${esc(w.month.toLowerCase())}` : 'the first winner goes here ♡'
  }
  function renderJoin() {
    joinBtn.disabled = D.none
    joinBtn.classList.toggle('in', D.joined)
    if (D.none) joinBtn.innerHTML = '<span>no draw right now</span><small>the next one opens soon · watch discord</small>'
    else if (D.joined) joinBtn.innerHTML = `<span>you're in${D.entryNumber ? ` · entry #${D.entryNumber}` : ''}</span><small>the real draw · see you at zero</small>`
    else joinBtn.innerHTML = '<span>join the real draw</span><small>free · one entry per person · discord</small>'
    joinBtn.setAttribute('aria-label', D.joined ? `you're in the real draw${D.entryNumber ? `, entry ${D.entryNumber}` : ''}` : D.none ? 'no draw right now' : 'join the real draw')
  }
  B.on(joinBtn, 'click', () => {
    poke()
    hooks.join(joinBtn)
  })

  /* ---------- clock (real draw) ---------- */
  const clockEl = $('.clock')
  let prevClock = '', clockOverride: number | null = null, sawFuture = false, zeroed = false
  function clockParts(ms: number): [number, string][] {
    const s = Math.max(0, Math.floor(ms / 1000))
    return [[Math.floor(s / 86400), 'd'], [Math.floor(s / 3600) % 24, 'h'], [Math.floor(s / 60) % 60, 'm'], [s % 60, 's']]
  }
  function renderClock() {
    if (D.none || D.endsAt == null) {
      if (prevClock !== 'soon') {
        prevClock = 'soon'
        clockEl.innerHTML = '<span class="u soon">soon<em>♡</em></span>'
        clockEl.setAttribute('aria-label', 'the next draw opens soon')
      }
      return
    }
    const ms = clockOverride != null ? clockOverride : D.endsAt - Date.now()
    if (ms > 0) sawFuture = true
    else if (sawFuture && !zeroed && clockOverride == null) {
      zeroed = true
      hooks.zero()
    }
    const parts = clockParts(ms), str = parts.map(([v, u], k) => (k ? String(v).padStart(2, '0') : String(v)) + u).join(' ')
    if (str === prevClock) return
    const old = prevClock
    prevClock = str
    clockEl.innerHTML = parts.map(([v, u], k) => {
      const t = k ? String(v).padStart(2, '0') : String(v)
      return `<span class="u">${[...t].map((c) => `<span class="d">${c}</span>`).join('')}<em>${u}</em></span>`
    }).join('')
    clockEl.setAttribute('aria-label', `the real draw is in ${parts.map(([v, u]) => v + u).join(' ')}`)
    const digs = str.replace(/[^0-9]/g, ''), od = old.replace(/[^0-9]/g, '')
    if (old && /\d/.test(old)) qa(clockEl, '.d').forEach((d, k) => digs[k] !== od[k] && d.animate([{ transform: 'translateY(-40%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.16,1,.3,1)' }))
  }

  /* ---------- entries (real joins only) ---------- */
  function showEntries(bump: boolean) {
    const entriesEl = sec.querySelector<HTMLElement>('.entries b')
    if (!entriesEl) return
    entriesEl.textContent = String(D.entries)
    if (bump) entriesEl.animate([{ transform: 'translateY(-8px) scale(1.3)' }, { transform: 'none' }], { duration: 400, easing: 'cubic-bezier(.34,1.56,.64,1)' })
  }

  /* ---------- capsule physics: two separate containers ---------- */
  const canvas = $<HTMLCanvasElement>('canvas.phys'), ctx = canvas.getContext('2d') as CanvasRenderingContext2D
  const bodies: Body[] = []
  let toyMode: 'dome' | 'free' = 'dome', crankW = 0, agitate = 0, jarWobble = 0
  let hover: Body | null = null, held: Body | null = null
  function mkBody(name: string, kind: 'real' | 'toy', o: Partial<Body> = {}): Body {
    const box = kind === 'real' ? JAR : DOME, a = rnd(0, Math.PI * 2), r = rnd(0, box.R - CR - 14)
    return Object.assign({ name, kind, box, x: box.x + Math.cos(a) * r, y: box.y + 20 + Math.sin(a) * r * 0.5, vx: rnd(-1, 1), vy: 0, a: rnd(0, 6.28), va: 0, color: kind === 'real' ? '#f0a0b8' : pick(TOY_COLORS), doodle: pick(['♡', '★', '✦', '?']), own: false, cheer: false, hidden: false, ret: false, s: 1 }, o)
  }
  const realCount = () => bodies.filter((b) => b.kind === 'real' && !b.hidden).length
  // the jar shows a sample of the real entries (the number above it is the truth); entrants stay anonymous
  const fillJar = () => {
    const want = D.none ? 0 : Math.min(9, D.entries - (D.joined ? 1 : 0))
    while (bodies.filter((b) => b.kind === 'real' && !b.own).length < want) bodies.push(mkBody('entry', 'real'))
  }
  fillJar()
  if (D.joined && !D.none) bodies.push(mkBody('you', 'real', { own: true }))
  for (let k = 0; k < 14; k++) bodies.push(mkBody('toy ' + (k + 1), 'toy', { color: TOY_COLORS[k % TOY_COLORS.length] }))
  const freeToy = (b: Body) => b.kind === 'toy' && toyMode === 'free'
  function physStep() {
    for (const b of bodies) {
      if (b.hidden || b.ret || b === held) continue
      b.vy += G
      b.vx *= 0.998
      b.vy *= 0.998
      if (b.kind === 'toy' && toyMode === 'dome' && (crankW || agitate)) {
        const dx = b.x - DOME.x, dy = b.y - DOME.y, d = Math.hypot(dx, dy) || 1
        b.vx += (-dy / d) * crankW * 1.5
        b.vy += (dx / d) * crankW * 1.5 - Math.abs(crankW) * rnd(0, 0.9)
        if (agitate) {
          b.vx += rnd(-1.6, 1.6) * agitate
          b.vy -= rnd(0, 2.4) * agitate
        }
      }
      if (b.kind === 'real' && jarWobble) {
        b.vx += rnd(-0.5, 0.5) * jarWobble
        b.vy -= rnd(0, 0.8) * jarWobble
      }
      b.x += b.vx
      b.y += b.vy
      b.va = Math.max(-0.25, Math.min(0.25, b.va)) // spin cap: collisions used to feed it back into runaway rotation
      b.a += b.va
      b.va *= 0.97
      if (!freeToy(b)) {
        const box = b.box, dx = b.x - box.x, dy = b.y - box.y, d = Math.hypot(dx, dy), lim = box.R - CR - 6
        if (d > lim) {
          const nx = dx / d, ny = dy / d
          b.x = box.x + nx * lim
          b.y = box.y + ny * lim
          const vn = b.vx * nx + b.vy * ny
          if (vn > 0) {
            b.vx -= (1 + E) * vn * nx
            b.vy -= (1 + E) * vn * ny
            b.va = (b.vx * -ny + b.vy * nx) / CR
          }
        }
      } else {
        if (b.y > FLOOR - CR) {
          b.y = FLOOR - CR
          if (b.vy > 0) {
            b.vy *= -E
            b.vx *= 0.9
            b.va = b.vx / CR
          }
        }
        if (b.x < 600 + CR) {
          b.x = 600 + CR
          b.vx = Math.abs(b.vx) * E
        }
        if (b.x > 1230 - CR) {
          b.x = 1230 - CR
          b.vx = -Math.abs(b.vx) * E
        }
      }
    }
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i]
      if (a.hidden || a.ret) continue
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j]
        if (b.hidden || b.ret || a.kind !== b.kind) continue
        const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, m = CR * 2
        if (d2 >= m * m || d2 === 0) continue
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, o = (m - d) / 2
        const wa = a === held ? 0 : 1, wb = b === held ? 0 : 1
        a.x -= nx * o * wa * (wb ? 1 : 2)
        a.y -= ny * o * wa * (wb ? 1 : 2)
        b.x += nx * o * wb * (wa ? 1 : 2)
        b.y += ny * o * wb * (wa ? 1 : 2)
        const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
        if (rv < 0) {
          const j2 = (-(1 + E) * rv) / 2
          if (wa) {
            a.vx -= j2 * nx
            a.vy -= j2 * ny
          }
          if (wb) {
            b.vx += j2 * nx
            b.vy += j2 * ny
          }
          a.va -= rv * 0.01
          b.va += rv * 0.01
        }
      }
    }
  }
  let shadeG: CanvasGradient | null = null
  function label(x: number, y: number, t: string, bg: string, fg: string) {
    ctx.font = '700 10px sans-serif'
    const w = ctx.measureText(t).width + 12
    ctx.fillStyle = bg
    ctx.beginPath()
    ctx.roundRect(x - w / 2, y, w, 16, 6)
    ctx.fill()
    ctx.fillStyle = fg
    ctx.textAlign = 'center'
    ctx.fillText(t, x, y + 11.5)
  }
  function draw() {
    ctx.clearRect(0, 0, 1280, 720)
    if (!shadeG) {
      shadeG = ctx.createRadialGradient(-7, -8, 1, 0, 0, CR)
      shadeG.addColorStop(0, 'rgba(255,255,255,.55)')
      shadeG.addColorStop(0.25, 'rgba(255,255,255,0)')
      shadeG.addColorStop(0.75, 'rgba(0,0,0,0)')
      shadeG.addColorStop(1, 'rgba(0,0,0,.3)')
    }
    for (const b of bodies) {
      if (b.hidden) continue
      const sc = (b === hover || b === held ? 1.14 : 1) * b.s
      ctx.save()
      ctx.translate(b.x, b.y)
      ctx.rotate(b.a)
      ctx.scale(sc, sc)
      if (b.kind === 'real') {
        // a real entry: solid pink shell, solid ring, a heart (entrants stay anonymous)
        ctx.save()
        ctx.beginPath()
        ctx.arc(0, 0, CR, 0, Math.PI * 2)
        ctx.clip()
        ctx.fillStyle = '#2a0d2e'
        ctx.fillRect(-CR, 0, CR * 2, CR)
        ctx.fillStyle = b.color
        ctx.fillRect(-CR, -CR, CR * 2, CR)
        ctx.fillStyle = 'rgba(0,0,0,.3)'
        ctx.fillRect(-CR, -1.5, CR * 2, 3)
        ctx.fillStyle = shadeG
        ctx.fillRect(-CR, -CR, CR * 2, CR * 2)
        ctx.restore()
        ctx.fillStyle = '#fde8ef'
        ctx.font = '900 13px sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText(b.own ? '★' : '♡', 0, 14)
        ctx.lineWidth = 3
        ctx.strokeStyle = '#fde8ef'
        ctx.beginPath()
        ctx.arc(0, 0, CR, 0, Math.PI * 2)
        ctx.stroke()
        if (b.own) {
          ctx.strokeStyle = '#c41428'
          ctx.beginPath()
          ctx.arc(0, 0, CR + 4, 0, Math.PI * 2)
          ctx.stroke()
        }
      } else {
        ctx.globalAlpha = 0.82
        ctx.save()
        ctx.beginPath()
        ctx.arc(0, 0, CR, 0, Math.PI * 2)
        ctx.clip()
        ctx.fillStyle = '#2a0d2e'
        ctx.fillRect(-CR, 0, CR * 2, CR)
        ctx.fillStyle = b.color
        ctx.fillRect(-CR, -CR, CR * 2, CR)
        ctx.fillStyle = shadeG
        ctx.fillRect(-CR, -CR, CR * 2, CR * 2)
        ctx.restore()
        ctx.globalAlpha = 1
        ctx.fillStyle = b.color
        ctx.font = '900 13px sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText(b.doodle, 0, 13)
        ctx.setLineDash([4, 3])
        ctx.lineWidth = 2
        ctx.strokeStyle = '#fde8ef'
        ctx.beginPath()
        ctx.arc(0, 0, CR, 0, Math.PI * 2)
        ctx.stroke()
        if (b.cheer) {
          ctx.lineWidth = 3
          ctx.strokeStyle = '#e9c46a'
          ctx.beginPath()
          ctx.arc(0, 0, CR + 5, 0, Math.PI * 2)
          ctx.stroke()
        }
        ctx.setLineDash([])
      }
      ctx.restore()
      if (b.own) label(b.x, b.y - CR - 24, 'you · in the draw', '#c41428', '#fde8ef')
      if (b.cheer) label(b.x, b.y - CR - 24, 'cheering ♡ just a toy', '#e9c46a', '#0c0010')
    }
  }
  function hitBody(x: number, y: number) {
    for (let k = bodies.length - 1; k >= 0; k--) {
      const b = bodies[k]
      if (!b.hidden && !b.ret && Math.hypot(b.x - x, b.y - y) < CR + 4) return b
    }
    return null
  }
  function dropInto(b: Body) {
    const box = b.box
    b.x = box.x + rnd(-6, 6)
    b.y = box.y - box.R + CR + 8
    b.vx = rnd(-1.2, 1.2)
    b.vy = 3
    if (!bodies.includes(b)) bodies.push(b)
  }

  /* ---------- nudge: playing before joining ---------- */
  let lastNudge = -1e9
  function played() {
    if (D.joined || D.none || busy || performance.now() - lastNudge < 20000) return
    lastNudge = performance.now()
    sayIt('psst. this side is just the show, no prize. the real draw is the pink button over there ♡', 'nudge_point_join')
    joinBtn.animate([{ transform: 'none' }, { transform: 'translateY(-6px) rotate(-3deg)' }, { transform: 'translateY(0) rotate(2deg)' }, { transform: 'none' }], { duration: 600, iterations: 2, easing: 'cubic-bezier(.34,1.56,.64,1)' })
    tween({ r: -20, sx: 1.05 }, 260, eBack).then(() => sleep(1400)).then(() => {
        if (!busy) return tween({ r: 0, sx: 1 }, 300, eBack)
      })
  }

  /* ---------- pointer: fling toys, cheer, inspect ---------- */
  let drag: { x0: number; y0: number; lx: number; ly: number; vx: number; vy: number; moved: boolean; ox: number; oy: number } | null = null
  B.on(stage, 'pointerdown', (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest('button,.rcol')) return
    const [x, y] = toStage(e), b = hitBody(x, y)
    if (!b) return
    poke()
    if (b.kind === 'real') return toast(b.own ? '<b>your entry ♡</b> sealed in the real draw jar' : '<b>a real entry.</b> the jar is sealed, nobody can touch it')
    held = b
    drag = { x0: x, y0: y, lx: x, ly: y, vx: 0, vy: 0, moved: false, ox: b.x - x, oy: b.y - y }
    stage.setPointerCapture(e.pointerId)
    e.preventDefault()
  })
  B.on(stage, 'pointermove', (e: PointerEvent) => {
    const [x, y] = toStage(e)
    if (drag && held) {
      drag.vx = x - drag.lx
      drag.vy = y - drag.ly
      drag.lx = x
      drag.ly = y
      if (Math.hypot(x - drag.x0, y - drag.y0) > 6) drag.moved = true
      held.x = x + drag.ox
      held.y = y + drag.oy
      held.vx = drag.vx
      held.vy = drag.vy
      if (toyMode === 'dome') {
        const dx = held.x - DOME.x, dy = held.y - DOME.y, d = Math.hypot(dx, dy), lim = DOME.R - CR - 6
        if (d > lim) {
          held.x = DOME.x + (dx / d) * lim
          held.y = DOME.y + (dy / d) * lim
        }
      }
      tip.classList.remove('on')
      return
    }
    if ((e.target as HTMLElement).closest('button,.rcol')) {
      if (hover) {
        hover = null
        tip.classList.remove('on')
        stage.style.cursor = ''
      }
      return
    }
    const b = hitBody(x, y)
    if (b !== hover) {
      hover = b
      stage.style.cursor = b ? (b.kind === 'toy' ? 'grab' : 'help') : ''
      if (b) {
        tip.textContent = b.kind === 'real' ? (b.own ? 'you · in the real draw' : 'a real entry · in the draw (sealed)') : 'just a toy · not in the draw · fling me'
        tip.classList.add('on')
      } else tip.classList.remove('on')
    }
    if (b) tip.style.transform = `translate(${x + 14}px,${y - 34}px)`
  })
  function endPointer() {
    if (!drag || !held) return
    const b = held, d = drag
    held = null
    drag = null
    played()
    if (!d.moved) {
      bodies.forEach((x) => (x.cheer = false))
      b.cheer = true
      b.vy -= 6
      b.vx += rnd(-2, 2)
      toast('<b>cheering for a toy ♡</b> it is just the show. toys are not in the draw', 2800)
      if (!busy && D.joined) {
        sayIt('cheers along with you, waving at the toy', 'cheer_toy')
        tween({ r: -12 }, 200, eBack).then(() => sleep(700)).then(() => {
        if (!busy) return tween({ r: 0 }, 300, eBack)
      })
      }
    } else {
      b.vx = clamp(d.vx * 1.4, -28, 28)
      b.vy = clamp(d.vy * 1.4, -28, 28)
      b.va = b.vx / CR
    }
  }
  B.on(stage, 'pointerup', endPointer)
  B.on(stage, 'pointercancel', endPointer)

  /* ---------- warm-up crank ---------- */
  const crankEl = $('.crank'), armEl = $('.crank .arm'), fill = $('.energy i'), mach = $('.mach')
  const HUB = { x: 650 + 298 + 26, y: 110 + 344 + 26 }
  let crankA = 0, crankAccum = 0, yourTurns = 0, energy = 20, crankDrag: { a: number; moved: number } | null = null, gagDone = false
  // a single slim bar on the machine (fills the warm-up round), no segments, no labels
  function setEnergy(v: number) {
    const was = energy
    energy = clamp(v, 0, 100)
    fill.style.transform = `scaleX(${energy / 100})`
    if (was < 100 && energy >= 100 && !busy) void warmUp()
  }
  function turnBy(da: number, who: 'you' | 'show') {
    crankA += da
    crankW = lerp(crankW, da, 0.5)
    if (who !== 'you') return
    crankAccum += Math.abs(da)
    while (crankAccum >= Math.PI * 2) {
      crankAccum -= Math.PI * 2
      yourTurns++
      setEnergy(energy + 6)
      played()
      if (yourTurns === 3 && !gagDone && !busy) void domeGag()
      else if (!busy && D.joined && yourTurns < 3) sayIt(yourTurns === 1 ? 'winds the warm-up crank with you, tongue out' : 'faster! the toy dome starts to wobble', 'wind_crank_with_you')
    }
  }
  function quarterTurn() {
    let prev = 0
    anim(320, (t) => {
      const v = eOut(t) * (Math.PI / 2)
      turnBy(v - prev, 'you')
      prev = v
    }, true)
  }
  B.on(crankEl, 'pointerdown', (e: PointerEvent) => {
    e.stopPropagation()
    poke()
    crankEl.setPointerCapture(e.pointerId)
    const [x, y] = toStage(e)
    crankDrag = { a: Math.atan2(y - HUB.y, x - HUB.x), moved: 0 }
  })
  B.on(crankEl, 'pointermove', (e: PointerEvent) => {
    if (!crankDrag) return
    const [x, y] = toStage(e), a = Math.atan2(y - HUB.y, x - HUB.x)
    let da = a - crankDrag.a
    if (da > Math.PI) da -= Math.PI * 2
    if (da < -Math.PI) da += Math.PI * 2
    crankDrag.a = a
    crankDrag.moved += Math.abs(da)
    turnBy(da, 'you')
  })
  B.on(crankEl, 'pointerup', () => {
    if (crankDrag && crankDrag.moved < 0.15) quarterTurn()
    crankDrag = null
  })
  B.on(crankEl, 'click', (e: MouseEvent) => {
    if (e.detail === 0) {
      poke()
      quarterTurn()
    }
  })

  /* ---------- her ---------- */
  let TOK = 0, busy = false, lastInput = performance.now(), idleN = 0
  const poke = () => (lastInput = performance.now())
  const lid = $('.lid')
  let lidA: Animation | undefined

  // warm-up gag: the 3rd crank turn pops the toy dome lid
  async function domeGag() {
    gagDone = true
    busy = true
    const tok = ++TOK, ok = () => tok === TOK && !dead
    sayIt('third turn. the lid pops off the toy dome. uh oh', 'lid_pop_shock')
    await tween({ sy: 1.15, sx: 0.9 }, 160, eOut)
    shake(14, 420)
    bang(820, 90, '*POP*')
    lidA = lid.animate([{ transform: 'none' }, { transform: 'translate(60px,-150px) rotate(200deg)', offset: 0.35 }, { transform: 'translate(170px,510px) rotate(530deg)', offset: 0.8 }, { transform: 'translate(176px,486px) rotate(540deg)', offset: 0.9 }, { transform: 'translate(178px,508px) rotate(540deg)' }], { duration: 1300, easing: 'cubic-bezier(.3,.2,.6,1)', fill: 'forwards' })
    later(() => dust(990, FLOOR), 1050)
    toyMode = 'free'
    bodies.forEach((b) => {
      if (b.hidden || b.kind !== 'toy') return
      b.vy = -rnd(9, 17)
      b.vx = rnd(-8, 8)
      b.va = rnd(-0.3, 0.3)
    })
    await tween({ sy: 1, sx: 1 }, 300, eBack)
    if (!ok()) return
    await sleep(1300)
    if (!ok()) return
    sayIt('looks at the mess. whistles. walks away very slowly', 'whistle_walk_away')
    await walk(1190, 1500)
    if (!ok()) return
    await sleep(400)
    await tween({ sx: -1 }, 220)
    await sleep(500)
    if (!ok()) return
    sayIt('comes back with a tiny broom and sweeps every toy back in', 'broom_sweep_back')
    await tween({ sx: 1 }, 220)
    await walk(HX, 900)
    if (!ok()) return
    bodies.forEach((b) => {
      if (b.hidden || b.kind !== 'toy') return
      const x0 = b.x, y0 = b.y, a = rnd(0, 6.28), r = rnd(0, 70), tx = DOME.x + Math.cos(a) * r, ty = DOME.y + 50 + Math.sin(a) * r * 0.5
      b.ret = true
      anim(900, (t) => {
        const e = eInOut(t)
        b.x = lerp(x0, tx, e)
        b.y = lerp(y0, ty, e) - Math.sin(Math.PI * t) * 220
        b.a += 0.2
        if (t >= 1) {
          b.ret = false
          b.vx = 0
          b.vy = 0
        }
      }, true)
    })
    for (let k = 0; k < 6; k++) await tween({ r: k % 2 ? 14 : -14 }, 140)
    await sleep(300)
    toyMode = 'dome'
    sayIt('the lid flies back, bonks her on the head on the way. she deserved it', 'lid_bonk_head')
    lidA.cancel()
    const hx = H.x - 820
    lid.animate([{ transform: 'translate(178px,508px) rotate(540deg)' }, { transform: `translate(${hx}px,${FLOOR - 270 - 110}px) rotate(360deg)`, offset: 0.45 }, { transform: `translate(${hx}px,${FLOOR - 270 - 130}px) rotate(300deg)`, offset: 0.55 }, { transform: 'translate(0,-40px) rotate(0)', offset: 0.85 }, { transform: 'none' }], { duration: 1500, easing: 'cubic-bezier(.4,0,.6,1)' })
    await sleep(660)
    bang(H.x, FLOOR - 300, '*BONK*')
    shake(8, 200)
    await tween({ sy: 0.8, sx: 1.12 }, 90, eOut)
    await tween({ sy: 1, sx: 1 }, 400, eBack)
    await sleep(600)
    dust(820, 120, 2)
    if (ok()) {
      busy = false
      sayIt(IDLE_CAPTION, 'idle_glass')
      poke()
    }
  }

  const tray = $('.tray')
  function makeDomCap(b: { kind: string; color: string }) {
    const c = document.createElement('div')
    c.className = 'dcap ' + b.kind
    c.style.setProperty('--c', b.color)
    c.innerHTML = '<i class="t"></i><i class="b"></i>' + (b.kind === 'real' ? '<span>♡</span>' : '')
    return c
  }

  // THE WARM-UP ROUND: toy machine only, joke prize, never touches the podium or the jar
  async function warmUp() {
    busy = true
    const tok = ++TOK, ok = () => tok === TOK && !dead
    cancelChoreo()
    sayIt('the warm-up meter is full! spits on her hands, grabs the toy crank', 'warmup_crank')
    await jump(1040, FLOOR, 50, 400)
    if (!ok()) return
    await land(4)
    toast('<b>warm-up round</b> · just for fun · not the draw · no prize', 2600)
    spot.classList.add('hot')
    await anim(2200, (t) => {
      turnBy(0.12 + t * 0.3, 'show')
      agitate = 0.25 + t * 0.8
      H.r = Math.sin(t * 50) * 6
      mach.style.transform = `rotate(${Math.sin(t * 60) * t * 1.5}deg)`
    })
    agitate = 0
    H.r = 0
    mach.style.transform = ''
    if (!ok()) return
    const b = pick(bodies.filter((x) => !x.hidden && x.kind === 'toy'))
    b.hidden = true
    $('.flap').animate([{ transform: 'none' }, { transform: 'rotateX(80deg)', offset: 0.3 }, { transform: 'rotateX(80deg)', offset: 0.7 }, { transform: 'none' }], { duration: 900 })
    const cap = makeDomCap(b)
    tray.appendChild(cap)
    cap.style.left = '30px'
    cap.style.top = '0px'
    cap.animate([{ transform: 'translateY(-60px) scale(.6)' }, { transform: 'translateY(0) scale(1.25,.75)', offset: 0.6 }, { transform: 'translateY(-14px) scale(.92,1.08)', offset: 0.8 }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.45,0,.55,1)' })
    later(() => dust(820, 610, 2), 380)
    await sleep(800)
    if (!ok()) return cap.remove()
    sayIt('grabs the toy, holds it over her head, twists it open. it is stuck. it is NOT stuck', 'twist_toy_overhead')
    await walk(900, 900)
    if (!ok()) return cap.remove()
    cap.remove()
    shakeEl.appendChild(cap)
    cap.style.left = '0'
    cap.style.top = '0'
    const px = H.x - 24, py = FLOOR - 270 - 56
    cap.style.transform = `translate(${px}px,${py}px)`
    cap.animate([{ transform: `translate(${px}px,${py}px) rotate(0)` }, { transform: `translate(${px}px,${py}px) rotate(-16deg)` }, { transform: `translate(${px}px,${py}px) rotate(16deg)` }, { transform: `translate(${px}px,${py}px)` }], { duration: 400, iterations: 2 })
    await tween({ r: -10 }, 200)
    await tween({ r: 10 }, 200)
    await tween({ r: 0 }, 300, eBack)
    if (!ok()) return cap.remove()
    cap.style.overflow = 'visible'
    q(cap, '.t').animate([{ transform: 'none' }, { transform: 'translate(-80px,-120px) rotate(-260deg)', offset: 0.5 }, { transform: 'translate(-140px,80px) rotate(-420deg)', opacity: 0 }], { duration: 1100, fill: 'forwards' })
    q(cap, '.b').animate([{ transform: 'none' }, { transform: 'translate(70px,-50px) rotate(200deg)', offset: 0.4 }, { transform: 'translate(120px,100px) rotate(320deg)', opacity: 0 }], { duration: 1000, fill: 'forwards' })
    bang(H.x, py - 20, '*pop*')
    const j = pick(JOKES), card = document.createElement('div')
    card.className = 'prize toyc'
    card.innerHTML = `<em>warm-up · no prize</em><b>${j[0]}</b>${j[1]}<small>just the show. the real draw is on the left ♡</small>`
    shakeEl.appendChild(card)
    card.style.left = 820 - 115 + 'px'
    card.style.top = '330px'
    card.animate([{ transform: 'translateY(120px) scale(.2) rotate(-10deg)', opacity: 0 }, { transform: 'translateY(-10px) scale(1.08) rotate(2deg)', opacity: 1, offset: 0.6 }, { transform: 'rotate(-2deg)' }], { duration: 700, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'forwards' })
    confetti(820, 340, 30, -Math.PI / 2, 2, 0.6, ['#e9c46a', '#fde8ef', '#f8cdd9'])
    sayIt('reads the joke out loud. she bows', 'read_and_bow')
    await tween({ sy: 0.8, r: 18 }, 300, eBack)
    await sleep(400)
    await tween({ sy: 1, r: 0 }, 300, eBack)
    for (let k = 0; k < 6; k++) later(() => glyph(rnd(700, 1100), rnd(560, 620), pick(['♡', '✦', '★'])), k * 120)
    await sleep(3400)
    spot.classList.remove('hot')
    gone(card.animate([{ opacity: 1 }, { transform: 'scale(1.2)', opacity: 0 }], { duration: 300, fill: 'forwards' }), card)
    dust(820, 380, 4)
    cap.remove()
    b.hidden = false
    dropInto(b)
    setEnergy(0)
    if (ok()) {
      busy = false
      await walk(HX, 1000)
      sayIt(IDLE_CAPTION, 'idle_glass')
      poke()
    }
  }

  // THE REAL DRAW: solemn but cute, only the sealed jar, the winner name comes from the backend

  async function realDraw(winner: string) {
    busy = true
    const tok = ++TOK, ok = () => tok === TOK && !dead
    cancelChoreo()
    // whatever the warm-up side was doing stops here
    agitate = 0
    mach.style.transform = ''
    lidA?.cancel()
    toyMode = 'dome'
    Object.assign(H, { y: FLOOR, r: 0, sx: 1, sy: 1 })
    const dim = $('.dim')
    // 1. lights: the room goes dark but for the jar, the camera leans in with her walk
    dim.classList.add('on')
    spot.classList.remove('hot')
    spot.classList.add('jar')
    sayIt('the real clock hit zero. she straightens her bow and walks to the sealed jar, very serious', 'solemn_walk')
    void camera(590, 440, 1.18, 2700)
    await walk(JAR.x + JAR.R + 70, 2700, 3)
    if (!ok()) return
    // 2. the padlock drops, the drum roll grows: light and jar beat faster and faster while the camera creeps closer
    sayIt('unlocks the padlock. closes her eyes. a soft drum roll', 'unlock_jar_eyes_closed')
    const lockA = $('.lock').animate([{ transform: 'none' }, { transform: 'translateY(-6px) rotate(-20deg)', offset: 0.3 }, { transform: 'translateY(300px) rotate(-200deg)', opacity: 0 }], { duration: 1200, easing: 'cubic-bezier(.5,0,.9,.5)', fill: 'forwards' })
    void camera(570, 400, 1.36, 3000, eIn)
    const glass = qa(sec, '.jarback,.jarglass,.jarcap')
    await anim(3000, (t) => {
      jarWobble = 0.2 + t * t * 1.5
      const beat = Math.sin(t * t * 60)
      spot.style.opacity = String(0.75 + 0.25 * beat)
      glass.forEach((g) => (g.style.rotate = `${beat * t * 1.6}deg`))
    })
    jarWobble = 0
    spot.style.opacity = ''
    glass.forEach((g) => (g.style.rotate = ''))
    if (!ok()) return
    await sleep(380) // everything holds its breath
    if (!ok()) return
    // 3. pop: the cap flies, one capsule shoots out, hangs in the light and falls into her hands
    let b = bodies.find((x) => x.kind === 'real' && !x.hidden && !x.own)
    if (!b) {
      b = mkBody(winner, 'real')
      bodies.push(b)
    }
    b.hidden = true
    const cap = makeDomCap(b)
    shakeEl.appendChild(cap)
    cap.style.left = '0'
    cap.style.top = '0'
    sayIt('a single capsule floats up out of the jar. she catches it with both hands', 'catch_floating_capsule')
    const capA = $('.jarcap').animate([{ transform: 'none', easing: 'cubic-bezier(.1,.8,.4,1)' }, { transform: 'translate(-70px,-150px) rotate(-220deg)', offset: 0.4, easing: 'cubic-bezier(.6,0,.9,.5)' }, { transform: 'translate(-130px,270px) rotate(-540deg)' }], { duration: 1300, fill: 'forwards' })
    shake(9, 320)
    dust(JAR.x, JAR.y - JAR.R, 5)
    const cx = JAR.x - 24, top = JAR.y - JAR.R - 112, hx = H.x - 24, hy = FLOOR - 200
    await cap.animate([
      { transform: `translate(${cx}px,${JAR.y - 24}px) scale(.7,1.3)`, easing: 'cubic-bezier(.1,.8,.3,1)' },
      { transform: `translate(${cx}px,${top - 14}px) scale(1.35)`, offset: 0.24, easing: 'ease-in-out' },
      { transform: `translate(${cx}px,${top}px) rotate(180deg) scale(1.3)`, offset: 0.48, easing: 'ease-in-out' },
      { transform: `translate(${cx}px,${top - 10}px) rotate(360deg) scale(1.3)`, offset: 0.72, easing: 'cubic-bezier(.5,0,.8,.6)' },
      { transform: `translate(${hx}px,${hy}px) rotate(360deg)` },
    ], { duration: 2600, fill: 'forwards' }).finished.catch(() => {})
    if (!ok()) return
    await tween({ sy: 0.9, sx: 1.07 }, 90, eOut)
    await tween({ sy: 1, sx: 1 }, 260, eBack)
    await sleep(350)
    if (!ok()) return
    // 4. the reveal: a flash, the room breathes out, the card comes out of the capsule and the name lands letter by letter
    sayIt('opens it gently. reads the name. gasps, hand over mouth', 'open_read_gasp')
    void camera(470, 420, 1.2, 900, eOut)
    const flash = document.createElement('i')
    flash.className = 'flash'
    flash.style.cssText = `left:${H.x}px;top:${hy + 24}px`
    shakeEl.appendChild(flash)
    gone(flash.animate([{ transform: 'scale(.1)', opacity: 1 }, { transform: 'scale(1)', opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.16,1,.3,1)' }), flash)
    cap.style.overflow = 'visible'
    q(cap, '.t').animate([{ transform: 'none' }, { transform: 'translate(40px,-120px) rotate(160deg)', opacity: 0 }], { duration: 900, fill: 'forwards', easing: 'cubic-bezier(.16,1,.3,1)' })
    void tween({ sy: 1.08, r: -6 }, 300, eBack)
    const name = [...at(winner)], card = document.createElement('div')
    card.className = 'prize realc'
    card.style.setProperty('--n', `${Math.min(68, Math.floor(400 / (name.length * 0.58)))}px`)
    card.innerHTML = `<em>the real draw</em><b aria-label="${esc(at(winner))}">${name.map((c) => `<i aria-hidden="true">${esc(c)}</i>`).join('')}</b>${esc(D.prize.toLowerCase())}<small>picked at random from ${D.entries} entries ♡</small>`
    stage.appendChild(card) // on the stage, not under the camera
    await card.animate([{ transform: `translate(${470}px,140px) scale(.08) rotate(20deg)`, opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: 'rotate(-2deg)', opacity: 1 }], { duration: 700, easing: 'cubic-bezier(.34,1.4,.64,1)', fill: 'forwards' }).finished.catch(() => {})
    if (!ok()) return card.remove()
    const step = Math.min(90, 900 / name.length)
    qa(card, 'b i').forEach((c, k) => c.animate([{ transform: 'translateY(-46px) rotate(-14deg) scale(1.5)', opacity: 0 }, { transform: 'translateY(4px) scale(1.1,.86)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: 250 + k * step, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'forwards' }))
    await sleep(250 + name.length * step + 300)
    if (!ok()) return card.remove()
    // 5. the whole room cheers: confetti from both wings, the toys jump in their dome
    dim.classList.add('half')
    shake(7, 300)
    confetti(40, 660, 60, -1.15, 0.6, 2.1, ['#f0a0b8', '#fde8ef', '#c41428'])
    confetti(960, 660, 60, -Math.PI + 1.15, 0.6, 2.1, ['#f0a0b8', '#fde8ef', '#c41428'])
    bodies.forEach((t) => {
      if (t.kind === 'toy' && !t.hidden) t.vy = -rnd(6, 12)
    })
    card.animate([{ scale: '1' }, { scale: '1.07', offset: 0.3 }, { scale: '1' }], { duration: 500, easing: 'ease-out' })
    sayIt(`bows to ${at(winner)}. claps. one tiny happy hop`, 'bow_clap_hop')
    await tween({ sy: 0.86, sx: 1.08, r: 0 }, 200, eOut)
    await jump(H.x, FLOOR, 70, 520)
    await land(4)
    await jump(H.x, FLOOR, 34, 360)
    await land(2)
    if (D.joined) {
      await sleep(1200)
      if (!ok()) return card.remove()
      sayIt('turns to you with a tiny consolation hug. next month maybe', 'consolation_hug')
      toast('<b>a consolation hug ♡</b> not a prize, just a hug. non transferable. (if it was you, she will DM you)', 4000)
    }
    await sleep(3200)
    if (!ok()) return card.remove()
    // 6. lights up: the camera steps back and the card flies home, to the "last winner" line
    dim.classList.remove('on', 'half')
    spot.classList.remove('jar')
    lockA.cancel()
    capA.cancel()
    cap.remove()
    b.hidden = false
    dropInto(b)
    await camera(640, 360, 1, 900)
    if (!ok()) return card.remove()
    const to = lastEl.getBoundingClientRect(), c = card.getBoundingClientRect()
    const dx = (to.left + to.width / 2 - c.left - c.width / 2) / S, dy = (to.top + to.height / 2 - c.top - c.height / 2) / S
    await card.animate([{ transform: 'rotate(-2deg)' }, { transform: 'translateY(-16px) rotate(2deg) scale(1.04)', offset: 0.25, easing: 'cubic-bezier(.6,0,.8,.4)' }, { transform: `translate(${dx}px,${dy}px) rotate(-8deg) scale(.12)`, opacity: 0.6 }], { duration: 750, fill: 'forwards' }).finished.catch(() => {})
    card.remove()
    renderTrophies([{ name: winner, prize: D.prize, month: 'just now' }])
    lastEl.animate([{ transform: 'scale(1.25,.7)' }, { transform: 'scale(.95,1.1)', offset: 0.5 }, { transform: 'none' }], { duration: 480, easing: 'ease-out' })
    dust(76 + to.width / S / 2, (to.top + to.height / 2 - scene.getBoundingClientRect().top - OY) / S, 3)
    await walk(HX, 2200)
    if (!ok()) return
    busy = false
    sayIt(IDLE_CAPTION, 'idle_glass')
    poke()
  }

  /* ---------- got a code? (straight to the real redeem popup) ---------- */
  const codeBtn = $<HTMLButtonElement>('.code')
  B.on(codeBtn, 'click', () => {
    poke()
    hooks.redeem('', codeBtn)
  })

  /* ---------- typed secrets (warm-up) ---------- */
  let typed = '', inView = false
  B.on(window, 'keydown', (e: KeyboardEvent) => {
    if (!inView || !freeKey(e) || e.key.length !== 1) return
    poke()
    typed = (typed + e.key.toLowerCase()).slice(-10)
    if (typed.endsWith('shake') && !busy) {
      typed = ''
      void shakeMachine()
    }
  })
  async function shakeMachine() {
    busy = true
    played()
    sayIt('grabs the toy machine and shakes it like a snow globe', 'shake_machine')
    agitate = 1.2
    shake(8, 900)
    await anim(900, (t) => {
      H.r = Math.sin(t * 40) * 10
      mach.style.transform = `rotate(${Math.sin(t * 40) * 2 * (1 - t)}deg)`
    })
    agitate = 0
    H.r = 0
    mach.style.transform = ''
    busy = false
    poke()
  }

  /* ---------- idle ---------- */
  async function idle() {
    if (busy || performance.now() - lastInput < 10000) return
    lastInput = performance.now()
    busy = true
    const tok = TOK, ok = () => tok === TOK && !dead
    if (idleN++ % 2 === 0 || D.none) {
      sayIt(IDLE_CAPTION + '. her breath fogs it up', 'cheek_glass')
      await walk(1012, 600)
      if (!ok()) return
      await tween({ sx: 0.86, r: -8 }, 300, eBack)
      bodies.forEach((b) => {
        if (b.kind === 'toy' && b.x > 880 && !b.hidden) {
          b.vx -= 3
          b.vy -= 2
        }
      })
      await sleep(2200)
      if (!ok()) return
      await tween({ sx: 1, r: 0 }, 300, eBack)
      await walk(HX, 600)
    } else {
      sayIt('looks over at the sealed jar on the left. whispers "good luck" to it', 'whisper_jar')
      await tween({ r: -14, sx: -1 }, 400)
      await sleep(1400)
      await tween({ r: 0, sx: 1 }, 400, eBack)
    }
    if (ok()) {
      busy = false
      poke()
    }
  }

  /* ---------- main loop ---------- */
  let lastNow = 0, lastIdle = 0, lastSec = 0, introDone = false
  B.add(loop(sec, (now) => {
    const r = sec.getBoundingClientRect()
    inView = r.top < innerHeight * 0.5 && r.bottom > innerHeight * 0.5
    if (!introDone && inView) {
      introDone = true
      intro()
    }
    const dt = Math.min(100, now - (lastNow || now))
    lastNow = now
    const NS = clamp(Math.round(dt / 16.7), 1, 4)
    for (let k = 0; k < NS; k++) physStep()
    crankW *= Math.pow(0.85, NS)
    if (Math.abs(crankW) < 0.001) crankW = 0
    armEl.style.transform = `rotate(${crankA}rad)`
    draw()
    for (const a of [...anims]) {
      const t = clamp((now - a.t0) / a.dur)
      a.fn(t)
      if (t >= 1) {
        anims.delete(a)
        a.res()
      }
    }
    applyHer()
    if (busy && !document.body.hasAttribute('data-rafbusy')) dispatchEvent(new Event('rk:busy'))
    document.body.toggleAttribute('data-rafbusy', busy) // the idle knock (RhythmBreakers) must not cover a draw or a show
    if (now - lastSec > 250) {
      lastSec = now
      if (clockOverride == null) renderClock()
    }
    if (inView && now - lastIdle > 1000) {
      lastIdle = now
      void idle()
    }
  }))
  B.on(sec, 'pointermove', poke)

  function intro() {
    poke() // the idle bit counted from the page load: it started on top of her entrance
    const hello = () => {
      sayIt(D.none ? 'no real draw tonight. this side is the warm-up show, just for fun ♡' : 'this side is the warm-up show, just for fun. the real draw is the pink button on the left ♡', 'point_both_sides')
      poke()
    }
    // the 3D her makes her own entrance into the slot (useArrival): only the landing is ours. A second fall here made her enter twice
    if (mascotOn()) {
      slot.addEventListener('mascot:landed', () => {
        if (dead || busy) return
        void land(10)
        later(() => !busy && hello(), 1700)
      }, { once: true })
      return
    }
    H.y = -300
    H.sy = 1.3
    sayIt('drops onto the warm-up side from the rigging, lands next to the toy crank', 'drop_from_rigging')
    // gravity-like (t²), 0.8 s
    later(() => anim(800, (t) => (H.y = lerp(-300, FLOOR, t * t))).then(() => land(10)).then(hello), 500)
  }

  /* ---------- layout ---------- */
  function fit() {
    const w = scene.clientWidth, h = scene.clientHeight
    S = Math.min(w / 1280, h / 720)
    OX = (w - 1280 * S) / 2
    OY = (h - 720 * S) / 2
    stage.style.transform = `translate(${OX}px,${OY}px) scale(${S})`
    // the plain floor lives outside the stage so it spans the whole width; it starts at the stage's floor line
    scene.style.setProperty('--floor', `${Math.round(OY + FLOOR * S)}px`)
    const k = Math.min(2, S * (devicePixelRatio || 1))
    canvas.width = Math.round(1280 * k)
    canvas.height = Math.round(720 * k)
    ctx.setTransform(k, 0, 0, k, 0, 0)
    shadeG = null
  }
  const ro = new ResizeObserver(fit)
  ro.observe(scene)
  B.add(() => ro.disconnect())
  fit()

  /* ---------- boot ---------- */
  renderTrophies()
  renderJoin()
  showEntries(false)
  setEnergy(energy)
  renderClock()
  applyHer()

  return {
    set(d) {
      const prev = D
      D = d
      if (prev.winners !== d.winners && !busy) renderTrophies()
      if (prev.endsAt !== d.endsAt || prev.none !== d.none) {
        prevClock = ''
        zeroed = false
        renderClock()
      }
      renderJoin()
      if (d.entries !== prev.entries) {
        showEntries(d.entries > prev.entries)
        if (d.entries > prev.entries && !(d.joined && !prev.joined) && !busy && realCount() < 11) dropInto(mkBody('entry', 'real'))
      }
      if (!d.none && prev.none) fillJar()
      if (d.joined && !prev.joined && !d.none) {
        // after the popup closes: her capsule drops into the sealed jar and she runs over to point at it
        const own = mkBody('you', 'real', { own: true })
        const drop = () => {
          if (dead) return
          if (document.querySelector('dialog[open]')) return void later(drop, 300)
          dropInto(own)
          if (busy) return
          busy = true
          sayIt('runs to the sealed jar and points as your capsule drops in. that one is in the real draw ♡', 'point_your_entry')
          walk(JAR.x + JAR.R + 70, 1700).then(() => tween({ r: -18 }, 240, eBack)).then(() => sleep(1600)).then(() => tween({ r: 0 }, 300, eBack)).then(() => walk(HX, 2000)).then(() => {
            busy = false
            poke()
          })
        }
        drop()
      }
    },
    draw(winner) {
      void realDraw(winner)
    },
    destroy() {
      dead = true
      document.body.removeAttribute('data-rafbusy')
      TOK++
      cancelChoreo()
      B.flush()
      P0.release()
      fx.replaceChildren()
      qa(shakeEl, '.dcap,.prize').forEach((n) => n.remove())
    },
  }
}
