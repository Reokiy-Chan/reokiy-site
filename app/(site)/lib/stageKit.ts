// Shared bits for the "stage" sections (journey, collabs, stats, raffles): a fixed design-size stage scaled to fit,
// one rAF loop per section, small math, and the pilot that turns the mockups' pose ids into the 3D mascot's real poses.
import { getPose, setPose, setPoseFor, type Pose } from '../mascot/director'
import { gagOff } from '../mascot/flags'

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const rnd = (a: number, b: number) => a + Math.random() * (b - a)
export const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)]
export const eOut = (t: number) => 1 - Math.pow(1 - t, 3)
export const eIn = (t: number) => t * t * t
export const eInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
export const eBack = (t: number) => {
  const c1 = 1.9
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
}
export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
export const narrow = () => matchMedia('(max-width: 767px)').matches
/** The small mockup thumbs (10 to 20 KB): walls, capsule faces, anything tiny and repeated. */
export const THUMB = (n: number) => `/images/journey/s_bg${(((n % 7) + 7) % 7) + 1}.webp`

/** A typed querySelector scoped to the section. */
export const q = <T extends Element = HTMLElement>(root: ParentNode, s: string) => root.querySelector(s) as T
export const qa = <T extends Element = HTMLElement>(root: ParentNode, s: string) => [...root.querySelectorAll(s)] as T[]

/** 0..1 through a pinned section (its height minus one screen), straight from the scroll position. */
export function pinProgress(sec: HTMLElement): number {
  const span = sec.offsetHeight - innerHeight
  if (span <= 0) return 0
  return clamp((scrollY - (sec.getBoundingClientRect().top + scrollY)) / span)
}

/** Scrolls the page so a pinned section sits at progress p (eased, cancelled by wheel or touch). */
export function scrollToProgress(sec: HTMLElement, p: number): void {
  const y = sec.getBoundingClientRect().top + scrollY + (sec.offsetHeight - innerHeight) * clamp(p)
  if (reduced()) return scrollTo(0, y)
  const y0 = scrollY
  const t0 = performance.now()
  const dur = clamp(500 + Math.abs(y - y0) / 8, 500, 1100)
  let stop = false
  const off = () => (stop = true)
  addEventListener('wheel', off, { once: true, passive: true })
  addEventListener('touchstart', off, { once: true, passive: true })
  const f = (now: number) => {
    if (stop) return
    const k = clamp((now - t0) / dur)
    scrollTo(0, y0 + (y - y0) * eInOut(k))
    if (k < 1) requestAnimationFrame(f)
    else {
      removeEventListener('wheel', off)
      removeEventListener('touchstart', off)
    }
  }
  requestAnimationFrame(f)
}

/** True when a key press is meant for the page, not a field or a popup. */
export const freeKey = (e: KeyboardEvent) => {
  const t = e.target as HTMLElement | null
  return !(t?.closest?.('input,textarea,select,[contenteditable],dialog')) && !document.querySelector('dialog[open]')
}

/**
 * Turns a mockup pose id into one of her existing poses (director.ts). Only acts while this section's slot is the one
 * she is drawn in (the stage marks it .has-3d), and lets go of a pose it set when she leaves. The caption bubble
 * (pose id + text) only exists with ?mockup, like MascotSlot's .act.
 */
const POSES: Record<string, Pose> = {
  // arriving, growing, landing
  walk_in: 'runSkid', step_up: 'dropSquash', offstage: 'leanIn', drop_from_rigging: 'dropSquash', drop_land_on_digit: 'dropSquash',
  jump_onto_number: 'dropSquash', land_proud: 'waveHero', solemn_walk: 'holdSign', slow_steps_podium: 'holdCup', fetch_hammer: 'runSkid',
  // pencil, tape, hands at the wall or the figures
  draw_line: 'reachRow', draw_on_frame: 'reachRow', tape_photo: 'reachRow', slap_sticker: 'reachRow', scribble_out: 'flail', tiptoe_cheat: 'reachRow',
  erase_sleeve: 'reachRow', yank_down: 'reachRow', climb_grab: 'reachRow', broom_sweep_back: 'reachRow', reroute_strings: 'reachRow',
  retie_all: 'reachRow', throw_photos: 'reachRow', hammer_pin: 'staple', screw_digit_back: 'staple', screw_bulb: 'staple', polish_sleeve: 'staple',
  water_plant: 'reachRow', tie_balloon: 'reachRow', kick_under_rug: 'footFlick', kick_board: 'footFlick',
  // ouch, oops, surprise
  bonk_lintel: 'rubHead', glare: 'rubHead', lid_bonk_head: 'rubHead', glare_offscreen: 'rubHead', facepalm: 'rubHead',
  glitch_respawn: 'flail', smack_frame: 'flail', panic_cover: 'cheekyCover', startle_dark: 'flail', startle_jump: 'flail', startle: 'flail',
  lid_pop_shock: 'flail', gasp: 'flail', gasp_point: 'flail', flinch: 'flail', wince: 'flail', duck: 'flail', stomp: 'flail', stomp_request: 'flail',
  stretch_ceiling: 'flail', spin_detective: 'flail', rip_down: 'flail', freeze_ears_down: 'stareTry', squint_light: 'stareTry',
  // happy
  idle_proud_to_camera: 'waveHero', idle_wave_offscreen: 'waveHero', wave_family: 'waveHero', idle_jump_arms_up: 'waveHero', cheer: 'waveHero',
  cheer_toy: 'waveHero', bow_clap_hop: 'waveHero', thumbs_up: 'waveHero', point_self: 'waveHero', turn_back_proud: 'waveHero', idle_hairflip: 'waveHero',
  conduct_wave: 'waveHero', read_and_bow: 'readTag', wink: 'blush', shush: 'cheekyCover',
  // pointing
  point_your_entry: 'reachRow', nudge_point_join: 'reachRow', point_down: 'reachRow', point_both_sides: 'reachRow', point_down_chip: 'reachRow',
  idle_point_shelf: 'reachRow', wag_finger: 'reachRow', look_back_wall: 'leanIn',
  // detective, reading
  magnify_peer: 'magnifier', adjust_glass: 'magnifier', detective_nod: 'magnifier', hold_cord: 'idle', unlock_jar_eyes_closed: 'readTag',
  // pulling, cranking, throwing
  brace: 'crank', pull_cord: 'crank', pull_cord_soft: 'crank', wind_crank_with_you: 'crank', warmup_crank: 'crank', shake_machine: 'kickCrank',
  throw_hat: 'paperPlane', catch_hat: 'catchCapsule', wind_up_throw: 'paperPlane', yeet: 'paperPlane', spare_digit_pocket: 'paperPlane',
  catch_floating_capsule: 'catchCapsule', catch_heart: 'catchCapsule', watch_ball: 'stareTry', twist_toy_overhead: 'openCapsule', open_read_gasp: 'openCapsule',
  spill_tin: 'flail', pull_drawer: 'reachRow', pluck_string: 'reachRow',
  // shy, pout, melt
  puff_cheeks: 'blush', pout_cheeks_puff: 'blush', consolation_hug: 'blush', melt: 'blush', hop_out_blush: 'blush', sip: 'holdCup',
  // lazy, idle, leaving
  idle_lost: 'stareTry', idle_whistle: 'cheekyCover', whistle_innocent: 'cheekyCover', hop_down_whistle: 'cheekyCover', whistle_walk_away: 'walkOff', stroll: 'walkOff',
  dust_hands: 'idle', lean_nod: 'leanSign', count_fingers: 'countCash', out_of_fingers: 'countCash', count_heads: 'countCash', react_comparison: 'blush',
  sit_in_slot: 'sitWave', sleep_on_board: 'dozeCounter', tap_pencil: 'dozeCounter', yawn_stretch: 'yawnArrive', foot_tap: 'idle', poke_digit: 'reachRow',
  balance_walk: 'walkOff', jump_wish_mark: 'reachRow', wishful_roll_back: 'reachRow', cheek_glass: 'pressGlass', whisper_jar: 'leanIn', close_curtains: 'reachRow',
  open_curtains: 'reachRow', shrug: 'idle', sigh: 'idle', idle_glass: 'pressGlass',
}

export type Pilot = { act: (id: string, text: string) => void; release: () => void }

export function pilot(slot: HTMLElement | null, bubble: { p: HTMLElement | null; t: HTMLElement | null }): Pilot {
  let mine: Pose | null = null
  let key = ''
  const sec = slot?.closest('section')?.id ?? ''
  const shown = () => !!slot?.classList.contains('has-3d')
  const mo = slot
    ? new MutationObserver(() => {
        if (!shown() && mine && getPose() === mine) setPose('idle')
        if (!shown()) mine = null
      })
    : null
  if (slot) mo!.observe(slot, { attributes: true, attributeFilter: ['class'] })
  return {
    act(id, text) {
      const k = id + text
      if (k !== key) {
        key = k
        if (bubble.p) bubble.p.textContent = 'pose · ' + id
        if (bubble.t) bubble.t.textContent = text
      }
      if (!shown()) return
      // switched off in the studio (flags.json, catalog id '<section>:<act>'): the page keeps working, she just does not act it
      if (gagOff(`${sec}:${id}`)) return
      const p = POSES[id] ?? 'idle'
      if (getPose() !== p) setPoseFor(`${sec}:${id}`, p)
      mine = p
    },
    release() {
      mo?.disconnect()
      if (mine && getPose() === mine) setPose('idle')
      mine = null
    },
  }
}

/** Runs `fn` every frame while the section is near the viewport and the tab is visible. */
export function loop(sec: HTMLElement, fn: (now: number) => void): () => void {
  let raf = 0
  let near = false
  const go = () => {
    if (!raf && near && !document.hidden) raf = requestAnimationFrame(tick)
  }
  const tick = (now: number) => {
    raf = 0
    fn(now)
    go()
  }
  const io = new IntersectionObserver(([e]) => {
    near = e.isIntersecting
    if (near) go()
  }, { rootMargin: '200px 0px' })
  io.observe(sec)
  const vis = () => go()
  document.addEventListener('visibilitychange', vis)
  return () => {
    io.disconnect()
    document.removeEventListener('visibilitychange', vis)
    if (raf) cancelAnimationFrame(raf)
    raf = 0
  }
}

/** A list of teardown callbacks: listeners, timers, observers. */
export function bag() {
  const fns: (() => void)[] = []
  return {
    add: (f: () => void) => fns.push(f),
    on: <K extends keyof HTMLElementEventMap>(el: EventTarget, ev: K | string, fn: (e: never) => void, o?: AddEventListenerOptions) => {
      el.addEventListener(ev, fn as EventListener, o)
      fns.push(() => el.removeEventListener(ev, fn as EventListener, o))
    },
    later: (fn: () => void, ms: number) => {
      const id = setTimeout(fn, ms)
      fns.push(() => clearTimeout(id))
      return id
    },
    flush: () => fns.splice(0).reverse().forEach((f) => f()),
  }
}
