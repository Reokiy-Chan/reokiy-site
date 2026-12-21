// #collabs · "the string board", quiet cut. Her photo in the middle, twelve friends tied to it with red string.
// One idea per moment: the photos fly onto the board once, then everything holds still until you touch it.
// Hover lights one string and shows its sticky note; click pins the note; drag moves a photo; "tug" is the one gag.
import { COLLABORATORS, type CollabKind, type Collaborator } from '../../content/collabs'
import { thumb } from '../thumb'
import { face } from '../motion'
import { bag, clamp, eOut, freeKey, lerp, loop, pilot, q, qa, sleep } from '../stageKit'

type Pt = { x: number; y: number }
type Rope = { a: () => Pt | null; b: () => Pt | null; sag: number; heavy: boolean; pts: (Pt & { ox: number; oy: number })[]; L: number; el: SVGPathElement; _c?: string }
type Person = Collaborator & {
  home: Pt; pos: Pt; rot0: number; rot: number; tilt: number; el: HTMLElement; pin: HTMLElement; rope: Rope
  free?: boolean; held?: boolean; intro?: { from: Pt; t0: number } | null
}

const PINC: Record<CollabKind, string> = { 'photo shoot': '#f0a0b8', video: '#c41428' }
const seeded = (i: number) => {
  const x = Math.sin(i * 12.9898) * 43758.5453
  return x - Math.floor(x)
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string)
const linkHtml = (l: { label: string; href: string }) =>
  l.href && l.href !== '#' ? `<a href="${esc(l.href)}" target="_blank" rel="noopener noreferrer">${esc(l.label)} ↗</a>` : `<span>${esc(l.label)}</span>`

/** Twelve spots in two loose wings around her photo; the top-left stays free for the title card. */
export const BOARD_SIZE = 12
const CELLS: Pt[] = [
  { x: 540, y: 64 }, { x: 420, y: 250 }, { x: 250, y: 330 }, { x: 560, y: 410 }, { x: 390, y: 450 }, { x: 110, y: 440 },
  { x: 900, y: 64 }, { x: 1020, y: 250 }, { x: 1190, y: 330 }, { x: 880, y: 410 }, { x: 1050, y: 450 }, { x: 1330, y: 440 },
]
const HUB = { x: 720, y: 150 }
const FLOOR = 780, LEDGE = 646
const NSEG = 12, G = 0.42

/** `people`: the saved list from the admin (the sample one when nothing is saved). Only the first BOARD_SIZE go on the board. */
export function mountCollabs(sec: HTMLElement, people: Collaborator[] = COLLABORATORS): () => void {
  const B = bag()
  let dead = false
  const later = (fn: () => void, ms: number) => B.later(() => !dead && fn(), ms)
  const $ = <T extends Element = HTMLElement>(s: string) => q<T>(sec, s)
  const scene = $('.scene'), stage = $('.stage'), svg = $<SVGSVGElement>('.strings'), pinsL = $('.pins')
  const hubEl = $('.hub'), slot = $('#cm'), hit = $('.herhit'), note = $('.note')
  const P0 = pilot(slot, { p: sec.querySelector('.say em'), t: sec.querySelector('.say span') })
  const say = sec.querySelector<HTMLElement>('.say')
  let S = 1
  const PEOPLE = people.slice(0, BOARD_SIZE)

  /* ---------- small juice: a squash, a puff. nothing else ---------- */
  function squash(el: Element | null, amt = 1, ms = 520) {
    if (dead || !el) return
    el.animate([{ transform: 'none' }, { transform: `scale(${1 + 0.22 * amt},${1 - 0.2 * amt})` }, { transform: `scale(${1 - 0.08 * amt},${1 + 0.12 * amt})` }, { transform: 'none' }], { duration: ms, easing: 'cubic-bezier(.34,1.56,.64,1)', composite: 'add' })
  }
  function puff(x: number, y: number) {
    if (dead) return
    const d = document.createElement('div')
    d.className = 'fx puff'
    d.style.left = x + 'px'
    d.style.top = y + 'px'
    stage.appendChild(d)
    d.animate([{ transform: 'scale(.4)', opacity: 0.6 }, { transform: 'scale(1.8)', opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.16,1,.3,1)' }).onfinish = () => d.remove()
  }

  /* ---------- caption (only visible with ?mockup) ---------- */
  let override = 0
  function gagSay(pose: string, text: string, ms = 2000) {
    override = performance.now() + ms
    P0.act(pose, text)
  }

  /* ---------- build ---------- */
  const polsL = $('.pols')
  const P: Person[] = PEOPLE.map((c, i) => {
    const cell = CELLS[i]
    const home = { x: cell.x + (seeded(i) - 0.5) * 24, y: cell.y + (seeded(i + 50) - 0.5) * 14 }
    const rot0 = (seeded(i + 99) - 0.5) * 10
    const el = document.createElement('div')
    el.className = 'pol'
    el.tabIndex = 0
    el.setAttribute('role', 'button')
    el.dataset.i = String(i)
    el.setAttribute('aria-label', `${c.name}, ${c.kind}. press enter for links`)
    el.innerHTML = `<div class="fr"><div class="ph"><img alt="" src="${esc(thumb(c.avatar))}" draggable="false" loading="lazy" decoding="async"></div><b>${esc(c.name)}</b></div>`
    polsL.appendChild(el)
    const pin = document.createElement('span')
    pin.className = 'pinhead'
    pin.style.background = PINC[c.kind]
    pinsL.appendChild(pin)
    return { ...c, home, pos: { ...home }, rot0, rot: rot0, tilt: 0, el, pin, rope: null as unknown as Rope }
  })
  const hubPinEl = document.createElement('span')
  hubPinEl.className = 'pinhead big'
  pinsL.appendChild(hubPinEl)

  /* ---------- ropes (verlet, 12 segments). they settle, then stay still ---------- */
  const ROPES: Rope[] = []
  function rope(a: () => Pt | null, b: () => Pt | null, sag = 1.07): Rope {
    const A = a() || b() || HUB, Bp = b() || A
    const r: Rope = { a, b, sag, heavy: false, pts: [], L: Math.max(4, (Math.hypot(Bp.x - A.x, Bp.y - A.y) * sag) / NSEG), el: document.createElementNS('http://www.w3.org/2000/svg', 'path') }
    for (let k = 0; k <= NSEG; k++) {
      const x = lerp(A.x, Bp.x, k / NSEG), y = lerp(A.y, Bp.y, k / NSEG)
      r.pts.push({ x, y, ox: x, oy: y })
    }
    svg.appendChild(r.el)
    ROPES.push(r)
    return r
  }
  let hubDy = 0, hubV = 0
  const hubPin = () => ({ x: HUB.x, y: HUB.y + hubDy })
  const personPin = (i: number) => () => (P[i].free ? null : P[i].pos)
  function stepRope(r: Rope) {
    const A = r.a(), Bp = r.b(), pts = r.pts, n = NSEG
    if (A && Bp) {
      const d = Math.hypot(Bp.x - A.x, Bp.y - A.y), tgt = Math.max(3, (d * r.sag) / n)
      r.L += (tgt - r.L) * 0.05
      if (r.L * n < d) r.L = d / n
    }
    for (let k = 0; k <= n; k++) {
      if ((k === 0 && A) || (k === n && Bp)) continue
      const p = pts[k], vx = (p.x - p.ox) * 0.96, vy = (p.y - p.oy) * 0.96
      p.ox = p.x
      p.oy = p.y
      p.x += vx
      p.y += vy + G * (k === n && r.heavy ? 4 : 1)
    }
    const pinEnds = () => {
      if (A) {
        pts[0].x = A.x
        pts[0].y = A.y
      }
      if (Bp) {
        pts[n].x = Bp.x
        pts[n].y = Bp.y
      }
    }
    pinEnds()
    for (let it = 0; it < 7; it++) {
      for (let k = 0; k < n; k++) {
        const a = pts[k], b = pts[k + 1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001, diff = (d - r.L) / d
        const fa = k === 0 && A, fb = k + 1 === n && Bp
        const wa = fa ? 0 : fb ? 1 : 0.5, wb = fb ? 0 : fa ? 1 : 0.5
        a.x += dx * diff * wa
        a.y += dy * diff * wa
        b.x -= dx * diff * wb
        b.y -= dy * diff * wb
      }
      pinEnds()
      for (let k = 0; k <= n; k++) {
        const lim = k === n && r.heavy && !Bp ? LEDGE - 124 : LEDGE - 2
        if (pts[k].y > lim) {
          pts[k].y = lim
          pts[k].ox = lerp(pts[k].ox, pts[k].x, 0.4)
        }
      }
    }
  }
  function drawRope(r: Rope) {
    const p = r.pts
    let d = `M${p[0].x.toFixed(1)} ${p[0].y.toFixed(1)}`
    for (let k = 1; k < NSEG; k++) d += ` Q${p[k].x.toFixed(1)} ${p[k].y.toFixed(1)} ${((p[k].x + p[k + 1].x) / 2).toFixed(1)} ${((p[k].y + p[k + 1].y) / 2).toFixed(1)}`
    d += ` L${p[NSEG].x.toFixed(1)} ${p[NSEG].y.toFixed(1)}`
    r.el.setAttribute('d', d)
  }
  function twang(r: Rope, amp: number) {
    const A = r.pts[0], Bp = r.pts[NSEG], dx = Bp.x - A.x, dy = Bp.y - A.y, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d
    const s = (Math.random() < 0.5 ? -1 : 1) * amp * (0.6 + Math.random() * 0.6)
    r.pts.forEach((p, k) => {
      const w = Math.sin((Math.PI * k) / NSEG)
      p.ox -= nx * s * w
      p.oy -= ny * s * w
    })
  }
  P.forEach((p, i) => (p.rope = rope(hubPin, personPin(i))))

  /* ---------- her: stands under her photo, only walks to fix a pin ---------- */
  const her = { x: 720, tx: 720, walk: 0, res: null as null | (() => void) }
  const walkTo = (x: number) => new Promise<void>((res) => {
    her.tx = clamp(x, 70, 1370)
    her.res = res
  })

  /* ---------- sticky note ---------- */
  let hov = -1, pinned = -1, drawerOpen = false
  let drag: { i: number; start: Pt; off: Pt; moved: boolean; last: Pt } | null = null
  let tugTween: { t0: number } | null = null

  function showNote(i: number, pin: boolean) {
    const p = P[i]
    note.innerHTML = `<button type="button" class="x" aria-label="close note">×</button><h3>${esc(p.name)}</h3><div class="hd">${esc(String(p.kind))} · since ${esc(String(p.since))}</div><p>"${esc(p.note)}"</p><div class="lk">${p.links.map(linkHtml).join('')}</div>`
    note.classList.add('on')
    note.classList.toggle('pinned', pin)
    note.dataset.i = String(i)
    q(note, '.x').onclick = () => unpin()
    placeNote()
  }
  function placeNote() {
    if (!note.classList.contains('on')) return
    const p = P[+(note.dataset.i ?? 0)], w = 220, h = note.offsetHeight
    const left = p.pos.x < 720
    const x = left ? p.pos.x + 62 : p.pos.x - 62 - w
    const y = clamp(p.pos.y - 6, 14, 630 - h)
    note.style.transform = `translate(${x}px,${y}px) rotate(${left ? 2 : -2}deg)`
  }
  const hideNote = () => pinned < 0 && note.classList.remove('on')
  function unpin() {
    pinned = -1
    note.classList.remove('on', 'pinned')
  }
  function setHov(i: number) {
    hov = i
    if (i >= 0 && pinned < 0) {
      showNote(i, false)
      gagSay('magnify_peer', `squints at ${P[i].name}`, 1600)
    }
    if (i < 0) hideNote()
  }

  /* ---------- the one gag: tug her photo, one pin pops, she fixes it with a tiny hammer ---------- */
  function popPin(i: number) {
    const p = P[i]
    if (p.free) return
    p.free = true
    p.rope.heavy = true
    p.rope.b = () => null
    if (pinned === i) unpin()
    later(() => repin(i), 1600)
  }
  let busy = Promise.resolve()
  function repin(i: number) {
    busy = busy.then(async () => {
      const p = P[i]
      if (dead || !p.free || p.held) return
      gagSay('fetch_hammer', `walks over to ${p.name} with a tiny hammer`, 3000)
      await walkTo(p.home.x)
      if (dead || !p.free || p.held) return
      const from = { ...p.rope.pts[NSEG] }, t0 = performance.now()
      p.rope.b = () => {
        const e = eOut(clamp((performance.now() - t0) / 450))
        return { x: lerp(from.x, p.home.x, e), y: lerp(from.y, p.home.y, e) }
      }
      await sleep(480)
      if (dead) return
      p.free = false
      p.rope.heavy = false
      p.rope.b = personPin(i)
      squash(p.pin, 1.4)
      p.tilt = 14
      twang(p.rope, 10)
      puff(p.home.x, p.home.y)
      gagSay('hammer_pin', `re-pins ${p.name}. tok!`, 1600)
      await sleep(600)
      if (!dead) await walkTo(720)
    })
  }
  function tug() {
    if (tugTween) return
    tugTween = { t0: performance.now() }
  }
  function releaseTug() {
    hubV = -18
    P.forEach((p) => twang(p.rope, 16))
    const pool = P.map((_, i) => i).filter((i) => !P[i].free)
    const i = pool[Math.floor(Math.random() * pool.length)]
    if (i !== undefined) later(() => popPin(i), 260)
    gagSay('pull_cord', 'yanks her own photo. twang. one pin gives up', 2000)
  }
  B.on($('.tug'), 'click', tug)

  /* ---------- loop ---------- */
  let inView = false, started = false, strolling = false, lastNow = 0
  function frame(now: number) {
    const r = sec.getBoundingClientRect()
    inView = r.top < innerHeight * 0.6 && r.bottom > innerHeight * 0.4
    if (!started && inView) {
      started = true
      intro()
    }
    if (tugTween) {
      const t = (now - tugTween.t0) / 380
      hubDy = eOut(clamp(t)) * 26
      hubV = 0
      if (t >= 1) {
        tugTween = null
        releaseTug()
      }
    } else {
      hubV += -hubDy * 0.22
      hubV *= 0.8
      hubDy += hubV
    }
    const dt = Math.min(50, now - (lastNow || now))
    lastNow = now
    const dx = her.tx - her.x
    if (Math.abs(dx) > 1) {
      her.x += Math.sign(dx) * Math.min(Math.abs(dx), dt * 0.42) // by the clock: it used to go twice as fast on a 144 Hz screen
      her.walk += dt * 0.021
    } else if (her.res) {
      her.x = her.tx
      const rr = her.res
      her.res = null
      rr()
    }
    const walking = Math.abs(dx) > 1, real = slot.classList.contains('has-3d')
    if (walking !== strolling) {
      strolling = walking
      face(slot, walking ? (dx > 0 ? 1 : -1) : 0)
      if (walking) gagSay('stroll', 'walks over', (Math.abs(dx) / 0.42) + 60)
    }
    slot.style.translate = `${her.x - 48}px ${FLOOR - 196}px`
    slot.style.transform = walking && !real ? `translateY(${-Math.abs(Math.sin(her.walk)) * 8}px) rotate(${Math.sign(dx) * 4}deg)` : ''
    hit.style.transform = `translate(${her.x - 48}px,${FLOOR - 196}px)`
    P.forEach((p) => {
      if (p.intro) {
        const t = clamp((now - p.intro.t0) / 700)
        if (t <= 0) p.pos = { ...p.intro.from }
        else {
          const e = eOut(t)
          p.pos = { x: lerp(p.intro.from.x, p.home.x, e), y: lerp(p.intro.from.y, p.home.y, e) - Math.sin(Math.PI * t) * 120 }
          p.rot = p.rot0 + (1 - e) * 30
        }
        if (t >= 1) {
          // it hits the board: the pin bites, its string sings, her own photo takes the knock
          p.intro = null
          p.rot = p.rot0
          p.tilt = (Math.random() < 0.5 ? -1 : 1) * 16
          squash(p.pin, 1.6)
          twang(p.rope, 9)
          hubV += 1.6
        }
      } else if (p.free) {
        const a = p.rope.pts[NSEG - 1], b = p.rope.pts[NSEG]
        p.pos = { x: b.x, y: b.y }
        const ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI - 90
        p.rot += (clamp(ang, -80, 80) - p.rot) * 0.3
      } else {
        p.pos = { ...p.home }
        p.tilt *= 0.86
        p.rot = p.rot0 + p.tilt
      }
    })
    ROPES.forEach((rp) => {
      stepRope(rp)
      drawRope(rp)
    })
    P.forEach((p, i) => {
      const c = hov >= 0 ? (i === hov ? 'hot' : 'dim') : hov === -2 ? 'hot' : ''
      if (p.rope._c !== c) {
        p.rope.el.setAttribute('class', c)
        p.rope._c = c
      }
      p.el.classList.toggle('dim', hov >= 0 && i !== hov)
      p.el.style.transform = `translate(${p.pos.x - 53}px,${p.pos.y - 8}px) rotate(${p.rot}deg)`
      p.pin.classList.toggle('off', !!p.free || !!p.intro)
      p.pin.style.transform = `translate(${p.pos.x}px,${p.pos.y}px)`
    })
    hubEl.style.transform = `translate(${HUB.x - 100}px,${HUB.y - 8 + hubDy}px) rotate(-2deg)`
    hubPinEl.style.transform = `translate(${HUB.x}px,${HUB.y + hubDy}px)`
    if (override < now) P0.act('stand_by_board', 'stands under her photo, hands behind her back')
    if (say) {
      const sw = say.offsetWidth || 220
      say.style.transform = `translate(${her.x > 1080 ? her.x - 60 - sw : her.x + 60}px,${FLOOR - 196 - 46}px)`
    }
    if (note.classList.contains('on')) placeNote()
  }
  B.add(loop(sec, frame))

  /* ---------- pointer ---------- */
  const toD = (e: PointerEvent | MouseEvent) => {
    const r = stage.getBoundingClientRect()
    return { x: (e.clientX - r.left) / S, y: (e.clientY - r.top) / S }
  }
  P.forEach((p, i) => {
    const el = p.el
    B.on(el, 'pointerenter', () => !drag && !p.intro && setHov(i))
    B.on(el, 'pointerleave', () => !drag && hov === i && setHov(-1))
    B.on(el, 'focus', () => setHov(i))
    B.on(el, 'blur', () => hov === i && setHov(-1))
    B.on(el, 'keydown', (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return
      e.preventDefault()
      pinned = i
      showNote(i, true)
      note.querySelector<HTMLElement>('a')?.focus()
    })
    B.on(el, 'pointerdown', (e: PointerEvent) => {
      if (p.free) return
      e.preventDefault()
      el.setPointerCapture(e.pointerId)
      const qq = toD(e)
      drag = { i, start: qq, off: { x: qq.x - p.pos.x, y: qq.y - p.pos.y }, moved: false, last: qq }
    })
    B.on(el, 'pointermove', (e: PointerEvent) => {
      if (!drag || drag.i !== i) return
      const qq = toD(e)
      if (!drag.moved && Math.hypot(qq.x - drag.start.x, qq.y - drag.start.y) > 4) {
        drag.moved = true
        el.classList.add('drag')
        p.held = true
        unpin()
        hideNote()
      }
      if (!drag.moved) return
      p.tilt = clamp(p.tilt + (qq.x - drag.last.x) * 0.9, -30, 30)
      p.home = { x: clamp(qq.x - drag.off.x, 30, 1410), y: clamp(qq.y - drag.off.y, 24, 500) }
      drag.last = qq
    })
    B.on(el, 'pointerup', () => {
      if (!drag || drag.i !== i) return
      const d = drag
      drag = null
      el.classList.remove('drag')
      p.held = false
      if (d.moved) return squash(p.pin, 1.2)
      if (pinned === i) unpin()
      else {
        pinned = i
        showNote(i, true)
      }
    })
  })
  B.on(hubEl, 'pointerenter', () => (hov = -2))
  B.on(hubEl, 'pointerleave', () => hov === -2 && (hov = -1))
  B.on(hubEl, 'click', tug)
  B.on(hubEl, 'keydown', (e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), tug()))
  B.on(hit, 'click', () => {
    squash(slot, 0.8)
    gagSay('flinch', "hey. she's busy holding all these strings", 1600)
  })
  B.on(stage, 'pointerdown', (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest('.pol,.note,.drawer,button,.m')) return
    unpin()
  })

  /* ---------- index drawer: everyone, including the ones that did not fit on the board ---------- */
  const drawer = $('.drawer')
  function setDrawer(o: boolean) {
    if (o === drawerOpen) return
    drawerOpen = o
    drawer.classList.toggle('open', o)
    drawer.setAttribute('aria-hidden', String(!o))
    drawer.toggleAttribute('inert', !o)
    if (o) {
      unpin()
      later(() => drawer.querySelector<HTMLElement>('.hd button')?.focus({ preventScroll: true }), 300)
    }
  }
  drawer.toggleAttribute('inert', true)
  B.on($('.idx'), 'click', () => setDrawer(!drawerOpen))
  B.on($('.drawer .hd button'), 'click', () => setDrawer(false))
  qa(drawer, '.row').forEach((r) => {
    const i = +(r.dataset.i ?? -1)
    B.on(r, 'pointerenter', () => (hov = i < P.length ? i : -1))
    B.on(r, 'pointerleave', () => (hov = -1))
  })

  /* ---------- keyboard (only while the board is on screen) ---------- */
  B.on(window, 'keydown', (e: KeyboardEvent) => {
    if (!inView || !freeKey(e)) return
    const k = e.key.toLowerCase()
    if (k === 'escape') {
      unpin()
      setDrawer(false)
    } else if (k === 't') tug()
  })

  /* ---------- intro: the photos fly onto the board one by one, after the title has landed ---------- */
  function intro() {
    sec.setAttribute('data-board', '')
    const t0 = performance.now() + 900
    P.forEach((p, i) => (p.intro = { from: { x: her.x, y: 620 }, t0: t0 + i * 90 }))
    later(() => { puff(690, FLOOR - 20); puff(750, FLOOR - 20); squash(slot, 0.7) }, 820)
    gagSay('throw_photos', 'tosses the photos up onto the board, one by one', 2600)
  }

  /* ---------- fit ---------- */
  function fit() {
    const W = scene.clientWidth, Hh = scene.clientHeight
    S = Math.min(W / 1440, Hh / 790)
    scene.style.setProperty('--s', String(S))
    scene.style.setProperty('--ox', (W - 1440 * S) / 2 + 'px')
  }
  const ro = new ResizeObserver(fit)
  ro.observe(scene)
  B.add(() => ro.disconnect())
  fit()
  for (let k = 0; k < 60; k++) ROPES.forEach(stepRope)
  P.forEach((p) => (p.intro = { from: { x: her.x, y: 620 }, t0: Infinity }))

  return () => {
    dead = true
    B.flush()
    P0.release()
    polsL.replaceChildren()
    pinsL.replaceChildren()
    svg.replaceChildren()
    stage.querySelectorAll('.fx').forEach((n) => n.remove())
  }
}
