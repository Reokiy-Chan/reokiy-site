// #stats · "mega digits over the dimmed wall" (docs/mockups/next2/stats). Ported from the mockup's stats.js.
// Which step is on screen and how far its odometers have rolled come ONLY from the scroll position of the pinned section.
// Her choreography is one-shot juice fired when a step is entered; a newer step cancels it cleanly.
import { STAT_GONE, STAT_STEPS, type StatItem, type StatStep } from '../../content/stats'
import { face } from '../motion'
import { THUMB, bag, clamp, eBack, eIn, eInOut, eOut, freeKey, lerp, loop, pilot, pinProgress, q, qa, rnd, scrollToProgress, sleep } from '../stageKit'

type Shop = { slotsTotal: number; slotsLeft: number } | null
type It = { label: string; value: number; d: number; sfx: string; dp: number; dt?: string; exact?: number; comparison: string; L: [number, number, number]; slots?: number[]; history?: number[]; humans?: boolean; hours?: boolean }
type Col = { el: HTMLElement; strip: HTMLElement; e: number; x: number; v: number; dx: number; dy: number; vy: number; rot: number; extra: number; drag: null | { x0: number; y0: number; lx: number; ly: number; vx: number; vy: number; moved: boolean; held?: boolean }; clicks: number[]; m: number; vis: boolean; cx: number; tr?: string }
type Item = { it: It; el: HTMLElement; fig: HTMLElement; cols: Col[]; N: number; fs: number; x: number; y: number; w: number; chip: HTMLElement | null; chipN: number; hidden: boolean }

// layout per step: [left, top, font px] of the hero figure and the two side figures (mockup coordinates, 1280x720 stage)
const HERO: [number, number, number] = [70, 322, 236]
const SIDE: [number, number, number][] = [[800, 236, 136], [800, 452, 136]]
const fmtN = (v: number, d: number) => (d ? v.toFixed(d) : Math.round(v).toLocaleString('en-US'))
const fmt = (it: It) => fmtN(it.value, it.d) + it.sfx
const dtext = (it: It) => it.dt || (it.dp > 0 ? `▲ ${it.dp}%` : it.dp < 0 ? `▼ ${-it.dp}%` : '')

function steps(shop: Shop, base: StatStep[]) {
  return base.map((s, si) => ({
    name: s.name,
    big: !!s.big,
    items: s.items.map((x: StatItem, k): It => {
      const it: It = { label: x.label, value: x.value, d: x.decimals ?? 0, sfx: x.suffix ?? '', dp: x.deltaPct, dt: x.deltaText, exact: x.exactValue, comparison: x.comparisonLabel ?? 'vs last month', history: x.history, L: s.big ? [96, 286, 330] : k ? SIDE[k - 1] : s.name === 'work' ? [90, 316, 250] : HERO }
      if (s.name === 'followers' && k === 0) it.humans = true
      if (s.big) it.hours = true
      if (/slots/i.test(x.label)) {
        // live from the shop (the commissions backend); the content value is the fallback
        const total = shop?.slotsTotal ?? (Number(it.sfx.replace('/', '')) || 4)
        const left = shop ? shop.slotsLeft : it.value
        it.value = left
        it.sfx = '/' + total
        it.slots = Array.from({ length: total }, (_, j) => (j < total - left ? 1 : 0))
      }
      return it
    }),
  }))
}

export function mountStats(sec: HTMLElement, shop: Shop, base: StatStep[] = STAT_STEPS): () => void {
  const B = bag()
  let dead = false
  const later = (fn: () => void, ms: number) => B.later(() => !dead && fn(), ms)
  const STEPS = steps(shop, base)
  const NSTEP = STEPS.length
  const $ = <T extends Element = HTMLElement>(s: string) => q<T>(sec, s)
  const scene = $('.scene'), stage = $('.stage'), shakeEl = $('.shake'), board = $('.board'), fx = $('.fx'), pops = $('.pops')
  const slot = $('#sm'), say = sec.querySelector<HTMLElement>('.say'), toastEl = $('.toast')
  const P0 = pilot(slot, { p: sec.querySelector('.say em'), t: sec.querySelector('.say span') })
  let S = 1

  // the absurd comparisons are computed from the real figures
  const humans = (STEPS.find((s) => s.name === 'followers')?.items ?? []).reduce((a, x) => a + (x.sfx === 'k' ? x.value : x.value / 1000), 0)
  const hoursIt = STEPS.flatMap((s) => s.items).find((x) => x.hours)
  const H0 = hoursIt?.value ?? 0
  const n0 = (v: number) => Math.round(v).toLocaleString('en-US')
  const COMPARE_PEOPLE = [
    `<b>${humans.toFixed(1)}k humans.</b> about ${n0((humans * 1000) / 80)} full vrchat instances (80 cap). she counted. twice.`,
    `<b>about ${((humans * 1000) / 20000).toFixed(1)} sold out o2 arenas.</b> she would still get stage fright.`,
    `<b>${n0(humans * 1000)} headpats</b> if each of you gave one. she melts at 10.`,
    `<b>stacked on shoulders: ~${n0(humans * 1.5)} km of you.</b> please do not.`,
  ]
  const COMPARE_HOURS = [`≈ ${n0(H0 / 24)} days, nonstop`, `≈ shrek, ${n0(H0 / 1.5)} times in a row`, `≈ ${(H0 / 2080).toFixed(1)} years of a full time job (unpaid)`, `≈ ${(H0 * 1200 / 1e6).toFixed(1)} million blinks in vrchat`]

  /* ---------- tiny animation engine (her + shake), driven by the main loop ---------- */
  const H = { x: 680, y: 560, r: 0, sx: 1, sy: 1 }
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
  function jump(x: number, y: number, h = 90, dur = 520) {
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
      H.sy = 1 + 0.16 * a - 0.16 * Math.max(0, 1 - t * 6)
      H.sx = 1 - 0.1 * a
      H.r = s * 9 * a
    })
  }
  let herOn: Item | null = null
  async function land(power = 10, ok = () => true) {
    dust(H.x - 40, H.y)
    dust(H.x + 40, H.y)
    impulse(H.x, power)
    shake(power * 0.6, 320)
    await tween({ sy: 0.72, sx: 1.22, r: 0 }, 90, eOut)
    if (!ok()) return
    await tween({ sy: 1.08, sx: 0.95 }, 140, eOut)
    if (!ok()) return
    await tween({ sy: 1, sx: 1 }, 260, eBack)
  }
  function shake(px = 8, dur = 300) {
    anim(dur, (t) => {
      const k = px * (1 - t)
      shakeEl.style.transform = t >= 1 ? '' : `translate(${rnd(-k, k)}px,${rnd(-k, k) * 0.7}px)`
    }, true)
  }
  let sayH = 40
  function sayIt(txt: string, pose: string) {
    P0.act(pose, txt)
    sayH = say?.offsetHeight ?? 40
  }
  function applyHer() {
    slot.style.translate = `${H.x - 75}px ${H.y - 290}px`
    slot.style.transform = `rotate(${H.r}deg) scale(${H.sx},${H.sy})`
    hit.style.transform = `translate(${H.x - 75}px,${H.y - 290}px)`
    if (say) say.style.transform = `translate(${clamp(H.x + 62, 10, 1270 - say.offsetWidth)}px,${clamp(H.y - 290 * H.sy - sayH - 14, 8, 700)}px)`
  }
  const hit = $('.herhit')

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
  function stars(x: number, y: number, n = 6, cls = 'star') {
    for (let k = 0; k < n; k++) {
      const s = document.createElement('i')
      s.className = cls
      s.style.left = x + 'px'
      s.style.top = y + 'px'
      fx.appendChild(s)
      if (cls === 'heart') s.textContent = '♡'
      const a = (k / n) * Math.PI * 2 + rnd(0, 0.5), v = rnd(40, 90)
      gone(s.animate([{ transform: 'scale(0) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * v}px,${Math.sin(a) * v}px) scale(1.2) rotate(180deg)`, opacity: 1, offset: 0.6 }, { transform: `translate(${Math.cos(a) * v * 1.2}px,${Math.sin(a) * v * 1.2 + 30}px) scale(.4) rotate(260deg)`, opacity: 0 }], { duration: 900, easing: 'ease-out' }), s)
    }
  }
  let toastT = 0
  function toast(html: string, ms = 3200) {
    toastEl.innerHTML = html
    toastEl.classList.add('on')
    clearTimeout(toastT)
    toastT = window.setTimeout(() => toastEl.classList.remove('on'), ms)
  }
  B.add(() => clearTimeout(toastT))

  /* ---------- the wall (small jpg thumbs, transform only, paused offscreen) ---------- */
  const wallt = $('.wallt'), rows: Animation[] = []
  let wallRate = 1, wallRateT = 1
  for (let r = 0; r < 5; r++) {
    const row = document.createElement('div')
    row.className = 'wr'
    const imgs = Array.from({ length: 8 }, (_, k) => `<img alt="" decoding="async" src="${THUMB(r * 3 + k)}">`).join('')
    row.innerHTML = imgs + imgs
    wallt.appendChild(row)
    const dir = r % 2 ? 1 : -1
    const a = row.animate([{ transform: `translateX(${dir > 0 ? -50 : 0}%)` }, { transform: `translateX(${dir > 0 ? 0 : -50}%)` }], { duration: (52 + r * 7) * 1000, iterations: Infinity })
    a.currentTime = r * 3100
    a.pause()
    rows.push(a)
  }
  function wallBurst(rate = 5, ms = 600) {
    wallRateT = rate
    later(() => wallRateT === rate && (wallRateT = 1), ms)
  }
  const tints = qa(sec, '.tint i')
  const setTint = (i: number) => tints.forEach((t, k) => t.classList.toggle('on', k === i))
  function popPhoto(x: number, y: number, label: string) {
    const im = new Image()
    im.alt = ''
    im.src = THUMB(Math.floor(rnd(0, 7)))
    pops.appendChild(im)
    im.style.left = x - 84 + 'px'
    im.style.top = y - 56 + 'px'
    const r = rnd(-14, 14), dx = rnd(-120, 120), fall = scene.clientHeight - y + 160
    gone(im.animate([{ transform: 'scale(.25) rotate(0)', opacity: 0 }, { transform: `translateY(-40px) scale(1.15) rotate(${r}deg)`, opacity: 1, offset: 0.22 }, { transform: `translate(${dx * 0.4}px,-20px) scale(1) rotate(${r * 1.2}deg)`, opacity: 1, offset: 0.5 }, { transform: `translate(${dx}px,${fall}px) scale(.95) rotate(${r * 5}deg)`, opacity: 1 }], { duration: 1700, easing: 'cubic-bezier(.4,0,.8,.6)' }), im)
    if (label) {
      const b = document.createElement('b')
      b.textContent = label
      pops.appendChild(b)
      b.style.left = x - 40 + 'px'
      b.style.top = y - 100 + 'px'
      gone(b.animate([{ transform: 'scale(0) rotate(-8deg)', opacity: 0 }, { transform: 'scale(1) rotate(-4deg)', opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.7 }, { opacity: 0, transform: 'translateY(-20px) rotate(-4deg)' }], { duration: 1600, easing: 'cubic-bezier(.34,1.56,.64,1)' }), b)
    }
  }

  /* ---------- figures (odometers) ---------- */
  let items: Item[] = []
  let boardStep = -1, spark: HTMLElement | null = null
  let yeeted = false
  try {
    yeeted = sessionStorage.getItem('rk-stats-yeet') === '1'
  } catch {}
  function buildItem(it: It, idx: number): Item {
    const [x, y, fs] = it.L, N = Math.round(it.value * 10 ** it.d)
    let s = String(N)
    if (it.d && s.length <= it.d) s = s.padStart(it.d + 1, '0')
    const el = document.createElement('div')
    el.className = 'it ' + (idx ? 'sec' : 'hero')
    el.tabIndex = 0
    el.style.left = x + 'px'
    el.style.top = y + 'px'
    el.setAttribute('aria-label', `${it.label}: ${it.exact?.toLocaleString('en-US') ?? fmt(it)}${it.dp ? `, ${it.dp > 0 ? 'up' : 'down'} ${it.dt ? it.dt.replace('▲ ', '') : Math.abs(it.dp) + '%'} ${it.comparison}` : ''}`)
    const fig = document.createElement('div')
    fig.className = 'fig'
    fig.style.fontSize = fs + 'px'
    fig.setAttribute('aria-hidden', 'true')
    const cols: Col[] = []
    ;[...s].forEach((_, p) => {
      const e = s.length - 1 - p
      if (it.d && e === it.d - 1) {
        const st = document.createElement('span')
        st.className = 'st'
        st.textContent = '.'
        fig.appendChild(st)
      }
      const c = document.createElement('span')
      c.className = 'col'
      c.innerHTML = '<span class="strip">' + '01234567890'.split('').map((n) => `<b>${n}</b>`).join('') + '</span>'
      fig.appendChild(c)
      cols.push({ el: c, strip: c.firstChild as HTMLElement, e, x: 0, v: 0, dx: 0, dy: 0, vy: 0, rot: 0, extra: 0, drag: null, clicks: [], m: -1, vis: true, cx: 0 })
      if (!it.d && e > 0 && e % 3 === 0) {
        const st = document.createElement('span')
        st.className = 'st'
        st.textContent = ','
        fig.appendChild(st)
      }
    })
    if (it.sfx) {
      const sf = document.createElement('span')
      sf.className = 'sfx'
      sf.textContent = it.sfx
      fig.appendChild(sf)
    }
    el.appendChild(fig)
    const shine = document.createElement('div')
    shine.className = 'shine'
    shine.innerHTML = '<i></i>'
    shine.style.height = fs + 'px'
    el.appendChild(shine)
    const meta = document.createElement('div')
    meta.className = 'meta'
    meta.innerHTML = `<span class="lb">${it.label}</span>${dtext(it) ? `<span class="dl ${it.dp < 0 ? 'dn' : ''}">${dtext(it)}${idx ? '' : ' <small>' + it.comparison + '</small>'}</span>` : ''}`
    el.appendChild(meta)
    if (it.exact != null && it.sfx) {
      const exact = document.createElement('small')
      exact.className = 'stat-exact'
      exact.textContent = it.exact.toLocaleString('en-US') + ' recorded'
      el.appendChild(exact)
    }
    if (it.slots) {
      const sl = document.createElement('div')
      sl.className = 'slots'
      sl.innerHTML = it.slots.map((f, k) => `<button type="button" class="${f ? 'f' : ''}" data-slot="${k}" aria-label="${f ? 'slot taken' : 'slot open, ask in commissions'}"></button>`).join('')
      el.appendChild(sl)
    }
    let chip: HTMLElement | null = null
    if (it.humans || it.hours) {
      chip = document.createElement('button')
      chip.className = 'total'
      ;(chip as HTMLButtonElement).type = 'button'
      chip.innerHTML = it.humans ? `<b>= ${humans.toFixed(1)}k humans</b> tap for scale` : `<b>${COMPARE_HOURS[0]}</b> tap`
      el.appendChild(chip)
    }
    return { it, el, fig, cols, N, fs, x, y, w: 0, chip, chipN: 0, hidden: false }
  }
  function measure(I: Item) {
    I.w = I.fig.offsetWidth
    for (const c of I.cols) c.cx = I.x + c.el.offsetLeft + c.el.offsetWidth / 2
  }
  const topOf = (I: Item) => I.y + I.fs * 0.15
  const baseOf = (I: Item) => I.y + I.fs * 0.86
  function buildBoard(i: number, animate: boolean) {
    board.querySelectorAll('.it:not(.leaving),.ghost:not(.leaving)').forEach((n) => n.classList.add('leaving'))
    boardStep = i
    items = STEPS[i].items.map(buildItem)
    items.forEach((I) => board.appendChild(I.el))
    items.forEach(measure)
    const neg = items.find((I) => I.it.dp < 0)
    if (neg && yeeted) {
      neg.el.style.visibility = 'hidden'
      neg.hidden = true
      makeGhost(neg, false)
    }
    items.forEach((I, n) => {
      I.cols.forEach((c, k) => (c.x = -14 - k * 3 - n * 4))
      if (!animate) return
      const parts = [...I.fig.children] as HTMLElement[]
      parts.forEach((p, k) => {
        const dl = 260 + n * 160 + k * 70
        p.animate([{ transform: 'translateY(-760px) scale(.9,1.5)', opacity: 0 }, { transform: 'translateY(0) scale(1.25,.7)', opacity: 1, offset: 0.55 }, { transform: 'translateY(-.14em) scale(.94,1.08)', offset: 0.76 }, { transform: 'none' }], { duration: 760, delay: dl, easing: 'cubic-bezier(.45,0,.55,1)', fill: 'backwards' })
        if (k % 2 === 0) later(() => dust(I.x + p.offsetLeft + p.offsetWidth / 2, I.y + I.fs * 0.88, 2), dl + 420)
      })
      q(I.el, '.meta').animate([{ transform: 'translateY(20px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 500, delay: 700 + n * 160, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' })
    })
  }
  function kickOut(dir: number) {
    qa(board, '.leaving').forEach((el) => {
      const parts = el.classList.contains('ghost') ? [el] : qa(el, '.fig>*,.meta,.slots,.total')
      parts.forEach((p) => {
        p.getAnimations().forEach((a) => a.cancel())
        if (dir < 0) {
          p.animate([{ transform: 'none' }, { transform: `translate(${rnd(-20, 20)}px,-30px) rotate(${rnd(-10, 10)}deg)`, offset: 0.25 }, { transform: `translate(${rnd(-60, 60)}px,900px) rotate(${rnd(-60, 60)}deg)` }], { duration: 750, easing: 'cubic-bezier(.5,0,.9,.5)', fill: 'forwards' })
          return
        }
        const vx = rnd(4, 22) * (Math.random() < 0.8 ? 1 : -1), vy = -rnd(14, 26), spin = rnd(-900, 900), kf: Keyframe[] = []
        for (let t = 0; t <= 1.0001; t += 0.1) {
          const f = t * 60
          kf.push({ transform: `translate(${vx * f}px,${vy * f + 0.9 * f * f}px) rotate(${spin * t}deg)`, opacity: t > 0.8 ? 1 - (t - 0.8) * 5 : 1 })
        }
        p.animate(kf, { duration: 1000, easing: 'linear', fill: 'forwards' })
      })
      later(() => el.remove(), 1100)
    })
  }
  function makeGhost(I: Item, fade = true) {
    const g = document.createElement('button')
    g.type = 'button'
    g.className = 'ghost'
    g.style.left = I.x - 10 + 'px'
    g.style.top = I.y - 6 + 'px'
    g.style.width = I.w + 40 + 'px'
    g.style.height = I.fs + 56 + 'px'
    g.innerHTML = `<b>${STAT_GONE}</b><small>(${I.it.label.toLowerCase()} · ${fmt(I.it)} · ▼ ${-I.it.dp}% ${I.it.comparison}. it's fine. she's fine.)</small>`
    g.setAttribute('aria-label', `${I.it.label} ${fmt(I.it)}, down ${-I.it.dp}% ${I.it.comparison}. ${STAT_GONE}`)
    board.appendChild(g)
    if (fade) requestAnimationFrame(() => g.classList.add('on'))
    else g.classList.add('on')
    g.addEventListener('click', () => peekBack(I))
  }
  function impulse(x: number, power = 10, r = 140, list = items) {
    for (const I of list) for (const c of I.cols) {
      const d = c.cx - x
      c.vy += power * Math.exp(-(d * d) / (2 * r * r))
    }
  }

  /* ---------- hover card: 12 month sparkline when there is history, else just the monthly change ---------- */
  function showSpark(I: Item) {
    if (I.hidden) return
    if (!spark) {
      spark = document.createElement('div')
      spark.className = 'spark'
      board.appendChild(spark)
    }
    const down = I.it.dp < 0, h = I.it.history
    if (h && h.length > 1) {
      const mx = Math.max(...h), mn = Math.min(...h) * 0.92, W = 190, Hh = 46
      const pts = h.map((v, k) => [k * (W / (h.length - 1)), Hh - ((v - mn) / (mx - mn || 1)) * Hh])
      const d = pts.map((p, k) => (k ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ')
      const last = pts[pts.length - 1]
      spark.innerHTML = `<span class="kick">last ${h.length} months · ${I.it.label}</span>
      <svg width="${W}" height="${Hh + 6}" viewBox="0 -3 ${W} ${Hh + 6}"><path d="${d} L${W} ${Hh} L0 ${Hh} Z" fill="rgba(240,160,184,.14)"/><path d="${d}" fill="none" stroke="${down ? '#c41428' : '#f0a0b8'}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${last[0]}" cy="${last[1]}" r="5" fill="#fde8ef"/><rect class="cov" x="-4" y="-6" width="${W + 12}" height="${Hh + 12}" fill="#0c0010"/></svg>
      <p>${down ? 'a little dip. she has opinions.' : 'up and to the right ♡'}</p>`
    } else {
      if (!dtext(I.it)) return hideSpark()
      spark.innerHTML = `<span class="kick">${I.it.label} · ${I.it.comparison}</span><b class="dd${down ? ' dn' : ''}">${dtext(I.it)}</b><p>${down ? 'a little dip. she has opinions.' : 'up and to the right ♡'}</p>`
    }
    const top = I.y + I.fs + 52 + (I.it.slots ? 52 : 0)
    spark.style.left = clamp(I.x, 10, 1270 - 220) + 'px'
    spark.style.top = Math.min(top, 600) + 'px'
    spark.classList.remove('on')
    void spark.offsetWidth
    spark.classList.add('on')
  }
  const hideSpark = () => spark?.classList.remove('on')

  /* ---------- scroll progress ---------- */
  let cur = pinProgress(sec), step = -1, rollF = 0
  const rng = $<HTMLInputElement>('.trk input'), fill = $('.trk .fill')
  B.on(rng, 'input', () => {
    scrollToProgress(sec, +rng.value / 1000)
    poke()
  })
  const goStep = (k: number) => scrollToProgress(sec, (clamp(k, 0, NSTEP - 1) + 0.62) / NSTEP)

  /* ---------- rail + step name ---------- */
  const rail = $('.rail'), sns = $('.sns')
  B.on(rail, 'click', (e: MouseEvent) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button')
    if (b) {
      goStep(+(b.dataset.k ?? 0))
      poke()
    }
  })
  function setName(i: number) {
    sns.style.transform = `translateY(${-30 * i}px)`
    $('.snum').textContent = String(i + 1)
    qa(rail, 'button').forEach((b, k) => b.classList.toggle('on', k === i))
  }

  /* ---------- choreography ---------- */
  let TOK = 0, busy = false, sitting = false, lastInput = performance.now(), idleN = 0
  const poke = () => (lastInput = performance.now())
  /** Where her feet go to stand ON the suffix letter (k, M, h): its glyph top, in her coordinates. Falls back to beside the number. */
  const leanSpot = (I: Item): [number, number] => {
    const e = I.fig.querySelector<HTMLElement>('.sfx')
    const par = slot.offsetParent as HTMLElement | null
    if (!e || !par || !e.offsetWidth) return [I.x + I.w + 88, baseOf(I) + 6]
    // the suffix may still be falling in from the ceiling: where it is going to be, not where it is (she used to jump after it, off the screen)
    const falling = [e, ...qa(I.el, '*')].flatMap((n) => n.getAnimations()).concat(I.el.getAnimations()), at = falling.map((a) => a.currentTime)
    falling.forEach((a) => { const end = a.effect?.getComputedTiming().endTime; if (typeof end === 'number' && Number.isFinite(end)) a.currentTime = end - 0.01 })
    const o = par.getBoundingClientRect(), k = o.width / par.offsetWidth || 1, r = e.getBoundingClientRect()
    falling.forEach((a, n) => (a.currentTime = at[n]))
    return [(r.left + r.width / 2 - o.left) / k, (r.top + r.height * 0.14 - o.top) / k]
  }
  async function waitRoll(ok: () => boolean, ms = 2400) {
    const t0 = performance.now()
    while (ok() && rollF < 0.985 && performance.now() - t0 < ms) await sleep(90)
  }
  async function onStep(i: number, prev: number) {
    const tok = ++TOK, ok = () => tok === TOK && !dead
    cancelChoreo()
    busy = true
    herOn = null
    sitting = false
    hideSpark()
    setTint(i)
    setName(i)
    sec.dataset.step = String(i)
    const dir = prev < 0 ? 0 : i > prev ? 1 : -1
    if (prev >= 0 && document.documentElement.hasAttribute('data-fast')) {
      // flying through: no wind-up, no kick; swap the board at once so nothing trails half drawn
      buildBoard(i, false)
      qa(board, '.leaving').forEach((n) => n.remove())
    } else if (prev >= 0) {
      sayIt(dir > 0 ? 'winds up and kicks the old numbers clean off the board' : 'grabs the old numbers by their tails and yanks them down', dir > 0 ? 'kick_board' : 'yank_down')
      await tween({ sy: 0.84, sx: 1.1, r: dir * -12 }, 130, eOut)
      if (!ok()) return // a newer step took over while she wound up: only that one builds the board
      buildBoard(i, true)
      kickOut(dir)
      wallBurst(5, 650)
      bang(H.x + dir * 70, H.y - 160, dir > 0 ? '*KICK*' : '*YANK*')
      later(() => ok() && popPhoto(rnd(80, scene.clientWidth - 260), rnd(60, scene.clientHeight * 0.4), Math.random() < 0.5 ? "she's in this one" : ''), 200)
      await tween({ sy: 1.06, sx: 0.95, r: dir * 24 }, 110, eOut)
      if (!ok()) return
      await tween({ r: 0, sy: 1, sx: 1 }, 260, eBack)
      if (!ok()) return
    } else buildBoard(i, true)
    await FX[FX_OF[STEPS[i].name] ?? 0](ok, prev)
    if (ok()) {
      busy = false
      poke()
    }
  }
  // the act follows the step's name, not its position: a step with no real numbers is not there
  const FX_OF: Record<string, number> = { followers: 0, watching: 1, 'time in VRChat': 2, work: 3 }
  const FX: ((ok: () => boolean, prev: number) => Promise<void>)[] = [
    // followers: first visit she drops from the ceiling ON a digit, then leans on the suffix
    async (ok, prev) => {
      const hero = items[0], four = hero.cols[Math.min(2, hero.cols.length - 1)]
      if (prev < 0) {
        H.x = four.cx
        H.y = -60
        H.sy = 1.3
        H.sx = 0.85
        H.r = 0
        sayIt('drops in from the ceiling and lands ON the 4. the digits squash', 'drop_land_on_digit')
        await sleep(900)
        if (!ok()) return
        await anim(380, (t) => (H.y = lerp(-60, topOf(hero), eIn(t))))
        if (!ok()) return
        herOn = hero
        bang(H.x, H.y - 40, '*thud*')
        await land(16, ok)
        if (!ok()) return
        await sleep(500)
        if (!ok()) return
      }
      herOn = null
      const [lx, ly] = leanSpot(hero)
      sayIt('hops off and leans her elbow on the k. nods along with the count', 'lean_nod')
      await jump(lx, ly, prev < 0 ? 70 : 140, 560)
      if (!ok()) return
      await land(6, ok)
      if (!ok()) return
      await tween({ r: -8 }, 300, eBack)
      for (let k = 0; k < 4 && ok(); k++) {
        await tween({ r: -11, sy: 0.97 }, 260)
        await tween({ r: -8, sy: 1 }, 260)
        await sleep(300)
      }
      if (ok() && rollF > 0.98 && hero.it.humans) sayIt('tap the humans chip. she did the maths', 'point_down_chip')
    },
    // watching: a figure went down -> pout, stomp stomp, yeet
    async (ok) => {
      const first = items[0], tw = items.find((I) => I.it.dp < 0), views = items.find((I) => I !== first && I !== tw)
      const [lx, ly] = leanSpot(first)
      sayIt('lands next to the views number, proud little bounce', 'land_proud')
      await jump(lx, ly, 150, 560)
      if (!ok()) return
      await land(8, ok)
      if (!ok()) return
      await waitRoll(ok)
      if (!ok() || !tw || !views) return
      if (yeeted) {
        sayIt('whistles, pretending that gap was always there', 'whistle_innocent')
        await tween({ r: 6 }, 400, eBack)
        return
      }
      await sleep(350)
      if (!ok()) return
      sayIt(`spots ${tw.it.label.toLowerCase()} went DOWN. freezes. ears drop. the whole wall holds its breath`, 'freeze_ears_down')
      wallRateT = 0
      await tween({ r: 0, sx: 1, sy: 1 }, 120)
      if (!ok()) return
      await anim(700, (t) => (H.x = lx + Math.sin(t * 60) * 1.5))
      if (!ok()) return
      sayIt(`cheeks puff up. glares at the ${fmt(tw.it)}`, 'pout_cheeks_puff')
      await tween({ sx: 1.12, sy: 0.93 }, 260, eBack)
      if (!ok()) return
      await sleep(450)
      if (!ok()) return
      for (let k = 0; k < 2; k++) {
        sayIt(k ? 'STOMP.' : 'stomp.', 'stomp')
        await tween({ y: ly - 46, sy: 1.12, sx: 0.92 }, 170, eOut)
        if (!ok()) return
        await tween({ y: ly, sy: 0.74, sx: 1.25 }, 90, eIn)
        if (!ok()) return
        shake(14, 380)
        dust(H.x - 40, H.y)
        dust(H.x + 40, H.y)
        impulse(H.x, 22, 900)
        bang(H.x + (k ? 50 : -50), H.y - 30, k ? '*STOMP*' : '*stomp*')
        await tween({ sy: 1, sx: 1.08 }, 180, eBack)
        if (!ok()) return
        await sleep(220)
        if (!ok()) return
      }
      sayIt(`climbs onto the ${views.it.label.toLowerCase()} number and grabs the ${fmt(tw.it)} by its edges`, 'climb_grab')
      const vx = views.x + Math.min(views.w, 260) * 0.55
      await jump(vx, topOf(views), 120, 520)
      if (!ok()) return
      herOn = views
      await land(8, ok)
      if (!ok()) return
      const lift = tw.el.animate([{ transform: 'none' }, { transform: `translate(${vx - tw.x - tw.w / 2}px,-40px) rotate(-8deg) scale(.95)` }], { duration: 420, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'forwards' })
      await tween({ sy: 1.08, sx: 0.94 }, 300, eBack)
      if (!ok()) return lift.cancel()
      sayIt('winds up. tongue out. full body', 'wind_up_throw')
      lift.cancel()
      const wind = tw.el.animate([{ transform: `translate(${vx - tw.x - tw.w / 2}px,-40px) rotate(-8deg) scale(.95)` }, { transform: `translate(${vx - tw.x - tw.w / 2 + 120}px,-10px) rotate(22deg) scale(.95)` }], { duration: 420, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'forwards' })
      await tween({ r: 22, sx: 0.96 }, 420, eOut)
      if (!ok()) return wind.cancel()
      sayIt('YEET', 'yeet')
      wind.cancel()
      yeeted = true
      try {
        sessionStorage.setItem('rk-stats-yeet', '1')
      } catch {}
      const kf: Keyframe[] = [], bx = vx - tw.x - tw.w / 2 + 120
      for (let t = 0; t <= 1.0001; t += 0.1) kf.push({ transform: `translate(${bx - 1500 * t}px,${-10 - 1100 * t + 700 * t * t}px) rotate(${22 - 900 * t}deg) scale(${0.95 - 0.6 * t})` })
      tw.el.animate(kf, { duration: 900, easing: 'cubic-bezier(.3,.4,.6,1)', fill: 'forwards' })
      tween({ r: -26, sx: 1.05, sy: 0.95 }, 140, eOut).then(() => {
        if (ok()) return tween({ r: 0, sx: 1, sy: 1 }, 420, eBack)
      })
      await sleep(900)
      if (!ok()) return
      tw.el.style.visibility = 'hidden'
      tw.hidden = true
      stars(16, 40, 5)
      bang(70, 60, 'ding')
      wallRateT = 1
      makeGhost(tw)
      sayIt(STAT_GONE + '. dusts off her hands', 'dust_hands')
      for (let k = 0; k < 3 && ok(); k++) {
        await tween({ sy: 0.96, r: -3 }, 120)
        await tween({ sy: 1, r: 3 }, 120)
      }
      if (!ok()) return
      await tween({ r: 0 }, 200, eBack)
      if (!ok()) return
      await sleep(500)
      if (!ok()) return
      herOn = null
      sayIt('hops back down, whistling. click the empty outline if you must know', 'hop_down_whistle')
      await jump(lx, ly, 120, 560)
      if (!ok()) return
      await land(5, ok)
    },
    // time in vrchat: stands on the big number, it bends; walks the top like a balance beam
    async (ok) => {
      const I = items[0], c4 = I.cols[Math.min(2, I.cols.length - 1)]
      sayIt(`jumps up ON the ${fmt(I.it)}. it is wider than her`, 'jump_onto_number')
      await jump(c4.cx, topOf(I), 200, 620)
      if (!ok()) return
      herOn = I
      bang(H.x, H.y - 30, '*boing*')
      await land(14, ok)
      if (!ok()) return
      sayIt('walks along the top like a balance beam. the number bends under her', 'balance_walk')
      const x0 = H.x, x1 = I.cols[I.cols.length - 1].cx + 60
      const real = slot.classList.contains('has-3d') // the walking clip has its own bob; she only sways for balance
      if (real) face(slot, x1 > x0 ? 1 : -1)
      await anim(2600, (t) => {
        H.x = lerp(x0, x1, lerp(t, eInOut(t), 0.4))
        H.r = Math.sin(t * 14) * (real ? 4 : 7)
        H.y = topOf(I) - (real ? 0 : Math.abs(Math.sin(t * 14)) * 6)
      })
      face(slot, 0)
      if (!ok()) return
      await tween({ r: 0 }, 200)
      sayIt('turns her back to read it... looks over her shoulder. proud smile ✧', 'turn_back_proud')
      await tween({ sx: -1 }, 260, eInOut)
      if (!ok()) return
      await sleep(900)
      if (!ok()) return
      await tween({ sx: 1, r: -5 }, 300, eBack)
      if (ok() && rollF > 0.98) toast(`<b>${fmt(I.it)} hours.</b> tap the chip under it, she found comparisons`, 3000)
    },
    // work: counts on her fingers, runs out, sits in an empty slot
    async (ok) => {
      const I = items[0], slotsI = items.find((x) => x.it.slots)
      const lx = I.cols[I.cols.length - 1].cx, ly = topOf(I) // on top of the number (no suffix to stand on)
      sayIt(`hops on top of the ${fmt(I.it)} and starts counting on her fingers`, 'count_fingers')
      await jump(lx, ly, 140, 560)
      if (!ok()) return
      await land(6, ok)
      if (!ok()) return
      for (let k = 1; k <= 10 && ok(); k++) {
        const f = document.createElement('b')
        f.className = 'fing'
        f.textContent = String(k)
        f.style.left = H.x + 20 + 'px'
        f.style.top = H.y - 210 + 'px'
        fx.appendChild(f)
        gone(f.animate([{ transform: 'translate(0,0) scale(.4)', opacity: 0 }, { transform: `translate(${(k - 5) * 9}px,-40px) scale(1.1)`, opacity: 1, offset: 0.3 }, { transform: `translate(${(k - 5) * 12}px,-90px) scale(.9)`, opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.16,1,.3,1)' }), f)
        await tween({ r: k % 2 ? -4 : 4, sy: 0.98 }, 110)
        await sleep(90)
      }
      if (!ok()) return
      sayIt(`runs out of fingers at 10. looks at your hand. ${Math.max(0, I.it.value - 10)} to go`, 'out_of_fingers')
      await tween({ r: 14, sx: 1.04 }, 300, eBack)
      if (!ok()) return
      await sleep(1300)
      if (!ok() || !slotsI) return
      const btn = slotsI.el.querySelector<HTMLElement>('.slots button:not(.f)')
      if (!btn) return
      const sx = slotsI.x + btn.offsetLeft + 20, sy = slotsI.y + btn.offsetTop
      sayIt('hops over and sits in an empty slot. she is not a slot', 'sit_in_slot')
      await jump(sx, sy, 160, 600)
      if (!ok()) return
      await land(5, ok)
      if (!ok()) return
      sitting = true
      await tween({ sy: 0.8, sx: 1.08 }, 260, eBack)
    },
  ]

  /* ---------- peek gag: the yeeted number sneaks back ---------- */
  let peeking = false
  async function peekBack(I: Item) {
    poke()
    if (peeking) return
    peeking = true
    const ghostFig = I.fig.cloneNode(true) as HTMLElement
    ghostFig.style.cssText += `;position:absolute;left:-40px;top:${I.y}px;font-size:${I.fs}px;z-index:20;pointer-events:none`
    board.appendChild(ghostFig)
    const a = ghostFig.animate([{ transform: 'translateX(-420px) rotate(20deg)' }, { transform: 'translateX(-250px) rotate(8deg)', offset: 0.35 }, { transform: 'translateX(-250px) rotate(12deg)', offset: 0.7 }, { transform: 'translateX(-460px) rotate(30deg)' }], { duration: 2200, easing: 'cubic-bezier(.34,1.3,.64,1)' })
    sayIt(`the ${fmt(I.it)} peeks back in. she glares. it leaves`, 'glare_offscreen')
    const r0 = H.r
    await sleep(600)
    tween({ r: -16, sx: 1.1 }, 200, eBack)
    await sleep(1100)
    tween({ r: r0, sx: 1 }, 300, eBack)
    a.onfinish = () => {
      ghostFig.remove()
      peeking = false
    }
  }

  /* ---------- digit toys: drag, flick, throw, polish ---------- */
  let holdT = 0
  const findCol = (el: Element) => {
    const I = items.find((x) => x.cols.some((c) => c.el === el))
    return I ? { I, c: I.cols.find((x) => x.el === el) as Col } : null
  }
  B.on(board, 'pointerdown', (e: PointerEvent) => {
    const colEl = (e.target as HTMLElement).closest('.col')
    const f = colEl && findCol(colEl)
    if (!f) return
    ;(colEl as HTMLElement).setPointerCapture(e.pointerId)
    poke()
    f.c.drag = { x0: e.clientX, y0: e.clientY, lx: e.clientX, vx: 0, vy: 0, ly: e.clientY, moved: false }
    f.I.el.style.zIndex = '15'
    hideSpark()
    clearTimeout(holdT)
    holdT = window.setTimeout(() => {
      if (f.c.drag && !f.c.drag.moved) {
        f.c.drag.held = true
        polish(f.I)
      }
    }, 750)
    e.preventDefault()
  })
  B.on(board, 'pointermove', (e: PointerEvent) => {
    const I = items.find((x) => x.cols.some((c) => c.drag))
    if (!I) return
    const c = I.cols.find((x) => x.drag) as Col, d = c.drag!
    const dx = (e.clientX - d.x0) / S, dy = (e.clientY - d.y0) / S
    if (!d.moved && Math.hypot(dx, dy) > 5) {
      d.moved = true
      clearTimeout(holdT)
      if (!busy) sayIt('gasps. somebody is pulling a digit out', 'gasp_point')
    }
    d.vx = (e.clientX - d.lx) / S
    d.vy = (e.clientY - d.ly) / S
    d.lx = e.clientX
    d.ly = e.clientY
    if (d.moved) {
      c.dx = dx
      c.dy = dy
      c.rot = clamp(d.vx * 2.4, -40, 40)
    }
  })
  function endDrag() {
    const I = items.find((x) => x.cols.some((c) => c.drag))
    if (!I) return
    const c = I.cols.find((x) => x.drag) as Col, d = c.drag!
    c.drag = null
    clearTimeout(holdT)
    later(() => (I.el.style.zIndex = ''), 600)
    if (d.held) return
    if (!d.moved) {
      c.extra += 10
      const now = performance.now()
      c.clicks = c.clicks.filter((t) => now - t < 1600)
      c.clicks.push(now)
      if (c.clicks.length >= 5) {
        c.clicks = []
        void fallOff(I, c)
      } else if (c.clicks.length === 3) toast('careful. it is a little loose', 1600)
      return
    }
    const dist = Math.hypot(c.dx, c.dy), sp = Math.hypot(d.vx, d.vy)
    if (dist > 230 || sp > 34) throwDigit(I, c, d.vx, d.vy)
    else later(() => dust(c.cx, I.y + I.fs * 0.9, 2), 260)
  }
  B.on(board, 'pointerup', endDrag)
  B.on(board, 'pointercancel', endDrag)
  B.add(() => clearTimeout(holdT))
  function throwDigit(I: Item, c: Col, vx: number, vy: number) {
    const sx = c.dx, sy = c.dy, kf: Keyframe[] = []
    vx = clamp(vx * 1.6, -60, 60)
    vy = clamp(vy * 1.6 - 6, -60, 40)
    for (let t = 0; t <= 1.0001; t += 0.1) {
      const f = t * 50
      kf.push({ transform: `translate(${sx + vx * f}px,${sy + vy * f + 0.9 * f * f}px) rotate(${t * 720 * Math.sign(vx || 1)}deg)` })
    }
    c.dx = 0
    c.dy = 0
    c.rot = 0
    c.vy = 0
    c.el.animate(kf, { duration: 800, easing: 'linear' }).onfinish = () => {
      c.el.animate([{ transform: 'translateY(-760px) scaleY(1.5)' }, { transform: 'translateY(0) scale(1.3,.65)', offset: 0.6 }, { transform: 'translateY(-.12em) scale(.94,1.06)', offset: 0.8 }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.45,0,.55,1)' })
      later(() => {
        dust(c.cx, I.y + I.fs * 0.9)
        impulse(c.cx, 8, 90, [I])
      }, 420)
      c.x -= 20
    }
    if (!busy) {
      sayIt('pulls a spare digit out of her pocket and drops it back in', 'spare_digit_pocket')
      tween({ r: -10 }, 200, eBack).then(() => tween({ r: 0 }, 300, eBack))
    }
  }
  async function fallOff(I: Item, c: Col) {
    const kf: Keyframe[] = [], floor = 700 - (I.y + I.fs), dir = Math.random() < 0.5 ? -1 : 1
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const b = t < 0.6 ? floor * (t / 0.6) ** 2 : floor - Math.sin(((t - 0.6) / 0.4) * Math.PI) * 40 * (1 - t)
      kf.push({ transform: `translate(${dir * 60 * t}px,${b}px) rotate(${dir * 90 * Math.min(1, t * 1.6)}deg)` })
    }
    toast('oh no. it fell off', 1500)
    const a = c.el.animate(kf, { duration: 1100, easing: 'linear', fill: 'forwards' })
    await sleep(700)
    dust(c.cx + dir * 40, 700)
    shake(6, 200)
    await sleep(500)
    if (!busy) sayIt('picks it up and screws it back in. tongue out', 'screw_digit_back')
    await sleep(400)
    a.cancel()
    c.el.animate([{ transform: `translate(${dir * 60}px,${floor}px) rotate(${dir * 90}deg)` }, { transform: 'translateY(-30px) rotate(720deg)', offset: 0.7 }, { transform: 'none' }], { duration: 900, easing: 'cubic-bezier(.34,1.56,.64,1)' })
    later(() => stars(c.cx, I.y + 20, 5), 800)
  }
  function polish(I: Item) {
    const sh = q(I.el, '.shine'), bar = sh.firstChild as HTMLElement
    sh.style.width = I.w + 'px'
    sh.animate([{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.9 }, { opacity: 0 }], { duration: 900 })
    bar.animate([{ transform: 'translateX(0) skewX(-18deg)' }, { transform: `translateX(${I.w + 160}px) skewX(-18deg)` }], { duration: 900, easing: 'cubic-bezier(.76,0,.24,1)' })
    later(() => stars(I.x + I.w - 20, I.y + 30, 6), 600)
    if (!busy) sayIt('breathes on it and polishes it with her sleeve', 'polish_sleeve')
  }

  /* ---------- hover / chips / slots ---------- */
  B.on(board, 'pointerover', (e: PointerEvent) => {
    const el = (e.target as HTMLElement).closest('.it')
    const I = el && items.find((x) => x.el === el)
    if (I && !I.cols.some((c) => c.drag)) showSpark(I)
  })
  B.on(board, 'pointerout', (e: PointerEvent) => {
    const el = (e.target as HTMLElement).closest('.it')
    if (el && !el.contains(e.relatedTarget as Node)) hideSpark()
  })
  B.on(board, 'focusin', (e: FocusEvent) => {
    const I = items.find((x) => x.el === e.target)
    if (I) showSpark(I)
  })
  B.on(board, 'focusout', hideSpark)
  B.on(board, 'click', (e: MouseEvent) => {
    const t = e.target as HTMLElement
    const ch = t.closest<HTMLElement>('.total')
    if (ch) {
      const I = items.find((x) => x.chip === ch)
      if (!I) return
      poke()
      ch.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12,.9)' }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.34,1.56,.64,1)' })
      if (I.it.hours) {
        I.chipN = (I.chipN + 1) % COMPARE_HOURS.length
        ch.innerHTML = `<b>${COMPARE_HOURS[I.chipN]}</b> tap`
        if (!busy) sayIt(['nods. very normal amount of hours', 'looks away. that is a lot of shrek', 'checks her bank account. unpaid', 'blinks. and blinks again'][I.chipN], 'react_comparison')
      } else {
        toast(COMPARE_PEOPLE[I.chipN], 3800)
        I.chipN = (I.chipN + 1) % COMPARE_PEOPLE.length
        if (!busy) {
          sayIt('tries to count heads. loses count at 40', 'count_heads')
          tween({ r: -14 }, 200, eBack).then(() => tween({ r: -8 }, 300))
        }
      }
      return
    }
    const sl = t.closest<HTMLElement>('[data-slot]')
    if (!sl) return
    poke()
    if (sl.classList.contains('f')) return toast('taken. somebody is getting a very good commission ♡', 2200)
    const open = sec.querySelectorAll('.slots button:not(.f)').length
    toast(`<b>${open} slot${open === 1 ? '' : 's'} open.</b> ask in #commissions, right below ↓`, 2600)
    if (sitting && !busy) {
      sitting = false
      sayIt('hops out of the slot, blushing. they really are open', 'hop_out_blush')
      const [lx, ly] = leanSpot(items[0])
      jump(lx, ly, 120, 560).then(() => land(4))
    }
  })

  /* ---------- background click: a photo pops out of the wall ---------- */
  B.on(scene, 'click', (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest('.it,.ghost,button,.spark,input')) return
    const r = scene.getBoundingClientRect()
    popPhoto(e.clientX - r.left, e.clientY - r.top, Math.random() < 0.4 ? "she's in this one" : Math.random() < 0.5 ? 'good night, that one' : '')
    poke()
    if (!busy) {
      sayIt('turns to look at the photo. that was a good night', 'look_back_wall')
      const r0 = H.r
      tween({ r: -14 }, 220, eBack).then(() => sleep(700)).then(() => {
        if (!busy) return tween({ r: r0 }, 300, eBack)
      })
    }
  })

  /* ---------- keyboard: steps with focus in the scene, typed words while it is on screen ---------- */
  let typed = '', fantasy = 0, inView = false
  const KONAMI = 'ArrowUp,ArrowUp,ArrowDown,ArrowDown,ArrowLeft,ArrowRight,ArrowLeft,ArrowRight,b,a'
  let keys: string[] = []
  B.on(window, 'keydown', (e: KeyboardEvent) => {
    if (!inView || !freeKey(e)) return
    poke()
    keys.push(e.key)
    keys = keys.slice(-10)
    if (keys.join(',') === KONAMI) {
      keys = []
      return void bigNumberEnergy()
    }
    const focused = document.activeElement === scene
    if (focused && (e.key === 'ArrowRight' || e.key === 'ArrowDown')) {
      goStep(step + 1)
      return e.preventDefault()
    }
    if (focused && (e.key === 'ArrowLeft' || e.key === 'ArrowUp')) {
      goStep(step - 1)
      return e.preventDefault()
    }
    if (focused && /^[1-9]$/.test(e.key) && Number(e.key) <= NSTEP) return goStep(+e.key - 1)
    if (focused && e.key === ' ') {
      e.preventDefault()
      return void stompKey()
    }
    if (e.key.length === 1) {
      typed = (typed + e.key.toLowerCase()).slice(-12)
      if (typed.endsWith('reokiy')) {
        typed = ''
        wave()
      }
      if (typed.endsWith('down')) {
        typed = ''
        toast("there is nothing down here. we don't talk about it.", 2000)
      }
    }
  })
  async function stompKey() {
    if (busy || sitting) return
    sayIt('stomps for you. every digit jumps', 'stomp_request')
    await tween({ sy: 1.12, y: H.y - 40 }, 160, eOut)
    await tween({ sy: 0.74, y: H.y + 40 }, 90, eIn)
    shake(12, 340)
    dust(H.x - 40, H.y)
    dust(H.x + 40, H.y)
    impulse(H.x, 20, 900)
    bang(H.x, H.y - 40, '*stomp*')
    await tween({ sy: 1, sx: 1 }, 260, eBack)
  }
  function wave() {
    const all = items.flatMap((I) => I.cols.map((c) => [I, c] as [Item, Col])).sort((a, b) => a[1].cx - b[1].cx)
    all.forEach(([I, c], k) => later(() => {
      c.vy -= 26
      if (k === all.length - 1) stars(c.cx, I.y, 6, 'heart')
    }, k * 70))
    toast('<b>reokiy</b> ♡ the digits do a little wave', 1800)
    if (!busy) sayIt('conducts the digits like an orchestra', 'conduct_wave')
  }
  async function bigNumberEnergy() {
    fantasy = 1
    toast('<b>big number energy.</b> (she wishes. not real numbers, rolling back)', 2600)
    if (!busy) sayIt('squints at the 9s. sighs. rolls them back by hand', 'wishful_roll_back')
    await sleep(2000)
    fantasy = 0
  }

  /* ---------- idle: she gets bored ---------- */
  async function idle() {
    if (busy || sitting || !items.length || performance.now() - lastInput < 9000) return
    lastInput = performance.now()
    busy = true
    const tok = TOK, ok = () => tok === TOK && !dead
    const kind = idleN++ % 3
    if (kind === 0) {
      const I = items[0], c = I.cols[I.cols.length - 1]
      sayIt('pokes the last digit. it rolls. she rolls it back', 'poke_digit')
      await tween({ r: -20, sx: 1.05 }, 240, eBack)
      if (!ok()) return
      c.extra += 1
      await sleep(700)
      c.extra -= 1
      await tween({ r: -8, sx: 1 }, 300, eBack)
    } else if (kind === 1) {
      sayIt('yawns. you have been staring for a while', 'yawn_stretch')
      await tween({ sy: 1.14, sx: 0.9, r: 0 }, 700, eInOut)
      if (!ok()) return
      await sleep(400)
      await tween({ sy: 1, sx: 1, r: -8 }, 400, eBack)
    } else {
      sayIt('taps her foot. the wall scrolls by. scroll on?', 'foot_tap')
      for (let k = 0; k < 4 && ok(); k++) {
        await tween({ sy: 0.96 }, 110)
        impulse(H.x, 3, 120)
        await tween({ sy: 1 }, 140)
      }
    }
    if (ok()) busy = false
  }

  /* ---------- main loop ---------- */
  let lastIdle = 0, lastNow = 0, playing = false
  B.add(loop(sec, (now) => {
    const r = sec.getBoundingClientRect()
    inView = r.top < innerHeight * 0.5 && r.bottom > innerHeight * 0.5
    const near = r.top < innerHeight && r.bottom > 0
    if (near !== playing) {
      playing = near
      rows.forEach((a) => (near ? a.play() : a.pause()))
    }
    const dt = Math.min(100, now - (lastNow || now))
    lastNow = now
    const NS = clamp(Math.round(dt / 16.7), 1, 5)
    const tgt = pinProgress(sec)
    cur += (tgt - cur) * (1 - Math.pow(0.88, NS))
    if (Math.abs(tgt - cur) < 0.0004) cur = tgt
    const p = cur * NSTEP, l = Math.min(1, p - Math.min(NSTEP - 1, Math.floor(p)))
    const iT = Math.min(NSTEP - 1, Math.floor(tgt * NSTEP))
    // far jumps follow the target; once the eased value catches up the step stays on the target's (no 3,0,1,0 flapping while cur lags)
    const i = Math.abs(tgt - cur) > 0.12 || step === iT ? iT : Math.min(NSTEP - 1, Math.floor(p))
    if (i !== step && near) {
      const prev = step
      step = i
      void onStep(i, prev)
    }
    fill.style.transform = `scaleX(${cur})`
    rng.value = String(Math.round(cur * 1000))
    rollF = eOut(clamp((l - 0.03) / 0.36))
    for (const I of items) {
      if (boardStep !== step) break
      const v = fantasy ? 10 ** I.cols.length - 1 : I.N * rollF
      let prevPos = 0
      const byE = [...I.cols].sort((a, b) => a.e - b.e)
      for (const c of byE) {
        let ps: number
        if (c.e === 0) ps = v
        else {
          const pm = ((prevPos % 10) + 10) % 10
          ps = Math.floor(v / 10 ** c.e) + Math.max(0, pm - 9)
        }
        prevPos = ps
        const T = ps + c.extra
        for (let n = 0; n < NS; n++) {
          c.v += (T - c.x) * 0.16
          c.v *= 0.74
          c.x += c.v
        }
        if (Math.abs(T - c.x) < 0.002 && Math.abs(c.v) < 0.002) {
          c.x = T
          c.v = 0
        }
        const m = ((c.x % 10) + 10) % 10
        if (Math.abs(m - c.m) > 0.0015) {
          c.strip.style.transform = `translateY(${-m}em)`
          c.m = m
        }
        const vis = rollF > 0.97 || c.e <= I.it.d || Math.floor(v / 10 ** c.e) >= 1 || !!fantasy
        if (vis !== c.vis) {
          c.vis = vis
          c.strip.style.opacity = vis ? '1' : '0.12'
        }
        if (!c.drag) {
          let sag = 0
          if (herOn === I) {
            const d = c.cx - H.x, w = I.fs * 0.55
            sag = I.fs * 0.075 * Math.exp(-(d * d) / (2 * w * w)) * (1.6 - H.sy * 0.6)
          }
          for (let n = 0; n < NS; n++) {
            c.vy += (sag - c.dy) * 0.2
            c.vy *= 0.72
            c.dy += c.vy
            c.dx *= 0.8
            c.rot *= 0.8
          }
          if (Math.abs(c.dx) < 0.05) c.dx = 0
          if (Math.abs(c.rot) < 0.05) c.rot = 0
        }
        const tr = c.dx || c.dy > 0.05 || c.dy < -0.05 || c.rot ? `translate(${c.dx.toFixed(1)}px,${c.dy.toFixed(1)}px) rotate(${c.rot.toFixed(1)}deg)` : ''
        if (tr !== c.tr) {
          c.el.style.transform = tr
          c.tr = tr
        }
      }
      I.chip?.classList.toggle('on', rollF > 0.98)
    }
    wallRate += (wallRateT - wallRate) * 0.08
    if (Math.abs(wallRate - wallRateT) < 0.01) wallRate = wallRateT
    for (const a of rows) if (Math.abs(a.playbackRate - wallRate) > 0.005) a.playbackRate = wallRate
    for (const a of [...anims]) {
      const t = clamp((now - a.t0) / a.dur)
      a.fn(t)
      if (t >= 1) {
        anims.delete(a)
        a.res()
      }
    }
    applyHer()
    if (inView && now - lastIdle > 1000) {
      lastIdle = now
      void idle()
    }
  }))
  B.on(sec, 'pointermove', poke)

  /* ---------- layout ---------- */
  function fit() {
    const w = scene.clientWidth, h = scene.clientHeight
    S = Math.min(w / 1280, h / 720)
    const OX = (w - 1280 * S) / 2, OY = (h - 720 * S) / 2
    stage.style.transform = `translate(${OX}px,${OY}px) scale(${S})`
  }
  const ro = new ResizeObserver(fit)
  ro.observe(scene)
  B.add(() => ro.disconnect())
  fit()
  // the digit cell width: measured once the display font is ready
  const measureDigit = () => {
    if (dead) return
    const t = document.createElement('span')
    t.style.cssText = 'position:absolute;visibility:hidden;font:900 100px var(--fd);letter-spacing:-.06em;font-variant-numeric:tabular-nums;white-space:nowrap'
    t.textContent = '0000000000'
    sec.appendChild(t)
    const dw = t.getBoundingClientRect().width / 1000 + 0.02
    t.remove()
    stage.style.setProperty('--dw', dw.toFixed(3) + 'em')
    items.forEach(measure)
  }
  measureDigit()
  document.fonts?.ready.then(measureDigit)

  return () => {
    dead = true
    TOK++
    B.flush()
    P0.release()
    rows.forEach((a) => a.cancel())
    wallt.replaceChildren()
    board.replaceChildren()
    fx.replaceChildren()
    pops.replaceChildren()
  }
}
