// Places -> recorded clips + framing. public/anim/slots.json = { pose: { mode?, variants: [{ clip?, loop?, weight?, shot?, zoom?, dx?, dy?, yaw? }] } }.
// The clip is public/anim/ready/<clip>.json (saved from /lab/anim). Every time the mascot takes a pose with a slot, one of its variants is
// picked ("random" by weight, never the same twice in a row; or "cycle" in order); its clip plays over the pose and its framing re-frames
// the camera (a full-body clip as a close-up, say). Leaving the pose undoes both. A bare { clip, ... } entry still works (one variant).
import { logAnim } from './animlog'
import { clipOff, loadFlags } from './flags'
import { slotKeyFor, splitKey } from './slotkey'
import { isFgKey, getPose, getPoseCtx, holdPose, onPose, setClip, setPoseCtx, setFraming, setSleeping, type ClipData, type Framing, type Pose } from './director'

/** `off: true` = switched off from the studio: the site never picks it (the studio can still force it to work on it). */
export type Variant = { clip?: string; loop?: boolean; weight?: number; off?: boolean } & Framing
/** `shared: true` on a general `pose` slot = actions without their own `pose@action` slot may use it too. */
export type Slot = { mode?: 'random' | 'cycle'; variants: Variant[]; shared?: boolean }
let slots: Record<string, Slot> | null = null
const cache = new Map<string, Promise<ClipData | null>>()

export function normalizeSlots(raw: unknown): Record<string, Slot> {
  const out: Record<string, Slot> = {}
  for (const [k, v] of Object.entries((raw ?? {}) as Record<string, Record<string, unknown>>)) {
    if (!v) continue
    if (Array.isArray(v.variants)) out[k] = { mode: v.mode === 'cycle' ? 'cycle' : 'random', variants: v.variants as Variant[], ...(v.shared ? { shared: true } : {}) }
    else out[k] = { mode: 'random', variants: [v as Variant] }
  }
  return out
}
export async function loadSlots(force = false): Promise<Record<string, Slot>> {
  if (!slots || force) {
    if (force) cache.clear()
    try {
      slots = normalizeSlots(await (await fetch('/anim/slots.json', { cache: 'no-store' })).json())
    } catch {
      slots = {}
    }
  }
  return slots!
}
const clipOf = (n: string) => {
  let p = cache.get(n)
  if (!p) cache.set(n, (p = fetch(`/anim/ready/${encodeURIComponent(n)}.json`).then((r) => (r.ok ? (r.json() as Promise<ClipData>) : null)).catch(() => null)))
  return p
}
export const framingOf = (s: Variant, pose?: string): Framing | null => {
  const layer = s.layer ?? (pose && isFgKey(pose) ? 'over' : undefined)
  return s.shot || s.zoom || s.dx || s.dy || s.yaw || layer ? { shot: s.shot, zoom: s.zoom, dx: s.dx, dy: s.dy, yaw: s.yaw, layer } : null
}

/** Downloads and parses the clips of these slots (pose or `pose@action` keys) ahead of time, one at a time, so taking the pose later starts its clip at once
 *  instead of showing the procedural pose for a few frames (and a long frame while the file is parsed). */
export async function preloadClips(keys: string[]): Promise<void> {
  const all = await loadSlots()
  await loadFlags()
  for (const k of keys)
    for (const v of all[k]?.variants ?? []) {
      if (!v.clip || !usable(v)) continue
      await clipOf(v.clip)
      await new Promise((r) => setTimeout(r, 60)) // never two parses in a row: no hitch on the slide-in
    }
}

/** A variant the site may pick: not switched off, and its clip not disabled as a whole (flags.json). */
export const usable = (v: Variant) => !v.off && !(v.clip && clipOff(v.clip))

export function startSlots(): () => void {
  let playing = ''
  const lastIdx: Record<string, number> = {}
  const stopClip = () => {
    if (playing) setClip(null)
    playing = ''
  }
  const pick = (p: string, s: Slot): number => {
    // indices stay those of the original array (the studio addresses variants by them); the switched-off ones are just skipped
    const ok = s.variants.map((v, i) => (usable(v) ? i : -1)).filter((i) => i >= 0)
    const last = lastIdx[p] ?? -1
    if (ok.length === 1) return ok[0]
    if (s.mode === 'cycle') return ok.find((i) => i > last) ?? ok[0]
    // weighted random, but never the one she just did
    const w = ok.map((i) => (i === last ? 0 : Math.max(0, s.variants[i].weight ?? 1)))
    let r = Math.random() * w.reduce((a, b) => a + b, 0)
    for (let k = 0; k < ok.length; k++) if ((r -= w[k]) < 0) return ok[k]
    return ok.find((i) => i > last) ?? ok[0]
  }
  /** `reuse`: keep the variant already chosen (the studio edited its settings); `forced`: play exactly that variant. */
  let runSeq = 0
  const run = async (p: Pose, o: { reuse?: boolean; forced?: number; key?: string } = {}) => {
    const my = ++runSeq
    const all = await loadSlots()
    const ctx = getPoseCtx()
    // the studio forcing an exact slot (general or pose@action) works on it even when it is not shared
    // the studio keeps working on the slot it forced (even a non-shared general one) while she holds that pose: slider saves reload the slots and must not drop it
    const sk = studioKey && all[studioKey] && splitKey(studioKey).pose === p ? studioKey : ''
    const key = o.key && all[o.key] ? o.key : sk || slotKeyFor(all, p, ctx)
    const s = key ? all[key] : undefined
    await loadFlags()
    // every variation off (or its clip disabled) = the pose has no slot, unless the studio forces one to work on it
    if (!key || !s || !s.variants.length || (o.forced === undefined && !s.variants.some(usable))) {
      setFraming(null)
      logAnim({ src: 'page', pose: p, action: ctx, slot: key || null, clip: null, variant: -1 })
      return stopClip()
    }
    const i = live && live.pose === key && o.forced === undefined ? Math.min(live.idx, s.variants.length - 1) : o.forced !== undefined ? Math.min(o.forced, s.variants.length - 1) : o.reuse && lastIdx[key] !== undefined && usable(s.variants[Math.min(lastIdx[key], s.variants.length - 1)]) ? Math.min(lastIdx[key], s.variants.length - 1) : pick(key, s)
    lastIdx[key] = i
    const v = s.variants[i]
    setFraming(live && live.pose === key && live.idx === i ? live.fr : framingOf(v, ctx ? `${p}@${ctx}` : p))
    if (!v.clip) { logAnim({ src: 'page', pose: p, action: ctx, slot: key, clip: null, variant: i }); return stopClip() }
    if (o.reuse && playing === v.clip) return
    const c = await clipOf(v.clip)
    if (!c || getPose() !== p || my !== runSeq) return // (a newer run took over while the clip loaded)
    if (o.reuse && playing === v.clip) return
    playing = v.clip
    logAnim({ src: o.forced !== undefined || live ? 'studio-pose' : 'page', pose: p, action: ctx, slot: key, clip: v.clip, variant: i, shot: v.shot, layer: v.layer, loop: !!v.loop })
    setClip(c, { loop: !!v.loop, fade: 0.3, onEnd: () => (playing = '') })
  }
  let force: number | undefined
  let fKey: string | undefined
  let frozeHold = false
  let clipHold = false
  let studioKey = ''
  let live: { pose: string; idx: number; fr: Framing | null } | null = null // framing being dragged in the studio (not saved yet)
  run(getPose())
  let lastP = ''
  const off = onPose((p) => {
    const f = force
    const forceKey = fKey
    force = undefined
    fKey = undefined
    // same pose, only the action changed (e.g. idle under another gag): a clip that is already looping keeps going instead of restarting from frame 0
    const same = p === lastP && f === undefined
    lastP = p
    run(p, { forced: f, key: forceKey, reuse: same })
  })
  // dev only: the /lab/anim studio drives the real site through this channel (force a pose / variant, reload the slots, preview a clip)
  if (process.env.NODE_ENV === 'production' || typeof BroadcastChannel === 'undefined') return off
  const ch = new BroadcastChannel('animlab')
  ch.onmessage = async (e) => {
    const d = e.data as { pose?: Pose; variant?: number; slots?: boolean; flags?: boolean; release?: boolean; sleep?: boolean; floor?: number | null; framing?: Framing | null; idx?: number; freeze?: boolean; goto?: string; at?: number; click?: string; times?: number; gap?: number } | ClipData | ClipData[] | null
    if (Array.isArray(d)) return setClip(d, { loop: true })
    if (d && !('q' in d) && 'freeze' in d) {
      // «Pausar web»: the page stops animating / reacting so she can be placed without anything else moving
      const id = 'animlab-freeze'
      document.getElementById(id)?.remove()
      if (d.freeze) {
        const st = document.createElement('style')
        st.id = id
        st.textContent = '*,*::before,*::after{animation-play-state:paused!important;transition:none!important;scroll-behavior:auto!important}body *{pointer-events:none!important}'
        document.head.appendChild(st)
        document.documentElement.dataset.frozen = '1' // page timers (hurry up, idle gags) check it
        if (!frozeHold) { frozeHold = true; holdPose(getPose()) }
      } else if (frozeHold) {
        delete document.documentElement.dataset.frozen
        frozeHold = false
        holdPose(null)
      }
      return
    }
    if (d && !('q' in d) && 'framing' in d) {
      // live while a framing slider is dragged: no save / reload round trip. It outlives page-triggered pose changes until the slots file is re-read
      live = d.pose !== undefined && d.idx !== undefined ? { pose: d.pose, idx: d.idx, fr: d.framing ?? null } : null
      return setFraming(d.framing ?? null)
    }
    if (d && 'pose' in d && d.pose) {
      // d.pose may be a full slot key `pose@action`: the action becomes the page context before forcing
      const { pose: target, action } = splitKey(d.pose) as { pose: Pose; action: string }
      const variant = d.variant
      const fk = d.pose
      await loadSlots(true)
      holdPose(null)
      setClip(null)
      playing = ''
      setTimeout(() => {
        // held, so the page's own timers cannot knock her out of it; the pose change picks the variant (forced, or per the slot's mode)
        force = variant
        fKey = fk
        studioKey = fk
        setPoseCtx(action)
        if (getPose() === target) run(target, { forced: variant, key: fk })
        else holdPose(target)
        holdPose(target)
      }, 80)
    } else if (d && 'goto' in d && d.goto) {
      // studio Gags view: scroll to a section (at = 0..1 of its scrollable length, for the pinned scroll-driven ones)
      const el = document.getElementById(d.goto)
      if (el) scrollTo({ top: el.getBoundingClientRect().top + scrollY + (d.at ?? 0) * Math.max(0, el.offsetHeight - innerHeight), behavior: 'instant' as ScrollBehavior })
    } else if (d && 'click' in d && d.click) {
      // studio Gags view: click an element N times (the bell, a corrupted save, the 404 hole...)
      const sel = d.click
      for (let i = 0; i < (d.times ?? 1); i++) setTimeout(() => document.querySelector<HTMLElement>(sel)?.click(), i * (d.gap ?? 350))
    } else if (d && 'floor' in d) {
      ;(window as unknown as { __mascot?: { setFloor?: (y: number | null) => void } }).__mascot?.setFloor?.(d.floor ?? null)
    } else if (d && 'sleep' in d) {
      setSleeping(!!d.sleep)
    } else if (d && 'release' in d) {
      studioKey = ''
      clipHold = false
      holdPose(null)
      setClip(null)
      playing = ''
    } else if (d && 'flags' in d) {
      // switches changed in the studio (a variation / clip / gag turned on or off): re-read flags.json and re-pick if the current one went off
      await loadFlags(true)
      live = null
      run(getPose(), { reuse: true })
    } else if (d && 'slots' in d) {
      await loadSlots(true)
      live = null
      run(getPose(), { reuse: true })
    } else if (d === null || 'q' in d) {
      // a raw clip from the studio: the pose is held while it plays so the page's own timers («hurry up», idle gags) cannot move her to another slot mid-loop
      if (d && !frozeHold && !clipHold) { clipHold = true; holdPose(getPose()) }
      else if (!d && clipHold) { clipHold = false; holdPose(null) }
      logAnim({ src: d ? 'studio-raw' : 'stop', pose: getPose(), clip: d ? '(clip del estudio)' : null })
      setClip(d as ClipData | null)
    }
  }
  return () => {
    off()
    ch.close()
  }
}
