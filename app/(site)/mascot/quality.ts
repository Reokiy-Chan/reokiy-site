/**
 * Adaptive quality for the mascot: the level table and the governor that moves between levels (pure, no three.js, so node
 * can test it). stage.ts measures each drawn frame, feeds `Governor.sample` and applies `QUALITY[level]` on every change.
 */

export type Level = 0 | 1 | 2 | 3 | 4
export type QSpec = { prMax: number; prMin: number; prScale: number; shadowSize: 1024 | 2048; shadowEvery: number; pcss: 0 | 1 | 2; outline: boolean; hair: 'full' | 'lite' | 'off'; twin: boolean; twinHair: boolean; mini: boolean; miniEvery: number; native: boolean; capMs: number }
export const QUALITY: Record<Level, QSpec> = {
  4: { prMax: 2, prMin: 1.5, prScale: 1, shadowSize: 2048, shadowEvery: 1, pcss: 2, outline: true, hair: 'full', twin: true, twinHair: true, mini: true, miniEvery: 2, native: true, capMs: 0 },
  3: { prMax: 1.5, prMin: 1.25, prScale: 1, shadowSize: 2048, shadowEvery: 1, pcss: 1, outline: true, hair: 'full', twin: true, twinHair: true, mini: true, miniEvery: 2, native: true, capMs: 0 },
  2: { prMax: 1.25, prMin: 1, prScale: 1, shadowSize: 2048, shadowEvery: 2, pcss: 0, outline: true, hair: 'lite', twin: true, twinHair: false, mini: true, miniEvery: 3, native: true, capMs: 0 },
  1: { prMax: 1, prMin: 1, prScale: 1, shadowSize: 1024, shadowEvery: 3, pcss: 0, outline: false, hair: 'off', twin: false, twinHair: false, mini: true, miniEvery: 2, native: true, capMs: 28 },
  0: { prMax: 1, prMin: 1, prScale: 0.85, shadowSize: 1024, shadowEvery: 6, pcss: 0, outline: false, hair: 'off', twin: false, twinHair: false, mini: false, miniEvery: 4, native: false, capMs: 28 },
}
export const LEVEL_NAME: Record<Level, string> = { 4: 'Alta', 3: 'Media', 2: 'Baja', 1: 'Mínima', 0: 'Emergencia' }
/**
 * Drawing-buffer pixel ratio. `native` levels never go below the screen's own ratio (capped at 1.5): a 125 % / 150 % Windows
 * screen at level 2 or 1 used to get a 1.25x / 1x buffer stretched up by the browser, which read as pixelated. Only the
 * emergency level renders under the screen resolution.
 */
/** Highest screen ratio a `native` level keeps 1:1: the top level draws 2x screens at 2x (no stretched, soft buffer), the rest stay at 1.5. */
export const nativeCap = (l: Level) => (l === 4 ? 2 : 1.5)
export const pixelRatioFor = (l: Level, dpr: number) => {
  const Q = QUALITY[l]
  const r = Math.min(Math.max(dpr || 1, Q.prMin), Q.prMax) * Q.prScale
  return Q.native ? Math.max(r, Math.min(dpr || 1, nativeCap(l))) : r
}

/** Integer 0..4 (numbers or numeric strings), else null. */
export const clampLevel = (n: unknown): Level | null => {
  if (n === null || n === undefined || n === '' || typeof n === 'boolean') return null
  const v = typeof n === 'string' ? Number(n) : n
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 4 ? (v as Level) : null
}
/** `?q=0..4` forces a level (no automatic changes, nothing saved). */
export function readForced(search: string): Level | null {
  try {
    return clampLevel(new URLSearchParams(search).get('q'))
  } catch {
    return null
  }
}

export const Q_KEY = 'rk-mascot-q'
export const Q_TTL = 7 * 24 * 3600 * 1000
const ls = () => (typeof localStorage === 'undefined' ? undefined : localStorage)
export function loadSaved(now: number, store: Pick<Storage, 'getItem'> | undefined = ls()): { level: Level; cap: Level } | null {
  try {
    const raw = store?.getItem(Q_KEY)
    if (!raw) return null
    const o = JSON.parse(raw) as { v?: unknown; level?: unknown; cap?: unknown; t?: unknown }
    const level = clampLevel(o.level)
    const cap = clampLevel(o.cap)
    if (o.v !== 1 || level === null || cap === null || typeof o.t !== 'number' || now - o.t >= Q_TTL) return null
    return { level, cap }
  } catch {
    return null
  }
}
export function saveLevel(level: Level, cap: Level, now: number, store: Pick<Storage, 'setItem'> | undefined = ls()): void {
  try {
    store?.setItem(Q_KEY, JSON.stringify({ v: 1, level, cap, t: now }))
  } catch {}
}
export function clearSaved(store: Pick<Storage, 'removeItem'> | undefined = ls()): void {
  try {
    store?.removeItem(Q_KEY)
  } catch {}
}
export function startLevel(o: { saved: { level: Level; cap: Level } | null; cores?: number; memory?: number; lite: boolean }): { level: Level; cap: Level } {
  const weak = (o.cores !== undefined && o.cores <= 4) || (o.memory !== undefined && o.memory <= 4)
  let level: Level = o.saved ? (Math.min(o.saved.level, o.saved.cap) as Level) : weak ? 3 : 4
  let cap: Level = o.saved ? o.saved.cap : 4
  if (o.lite) {
    cap = Math.min(cap, 3) as Level
    level = Math.min(level, cap) as Level
  }
  return { level, cap }
}

export const ALPHA = 0.06
export const WARMUP_MS = 1000
export const RESUME_GAP_MS = 250
export const RESUME_IGNORE_MS = 500
export const SPIKE_MS = 100
export const AFTER_CHANGE_MS = 1000
export const DOWN_IV = 22
export const DOWN_WORK = 9
export const UP_IV = 18.5
export const UP_WORK = 5
export const UP_WORK_CAPPED = 4
export const DOWN_HOLD_MS = 2000
export const UP_HOLD_MS = 12000
export const COOLDOWN_MS = 3000
export const UP_AFTER_DOWN_MS = 20000
export const FLIP_MS = 15000
export const GAIN_MIN = 0.08

export type GovEvent = { from: Level; to: Level; reason: string; at: number }
export type GovSnapshot = { level: Level; cap: Level; forced: boolean; frozen: boolean; avgIv: number; avgWork: number; fps: number; last: GovEvent | null; samples: number; ignored: number }

export class Governor {
  private lvl: Level
  private cap: Level
  private readonly onChange: (e: GovEvent) => void
  private start: number
  private forced = false
  private frozen = false
  private avgIv = 0
  private avgWork = 0
  private hasIv = false
  private hasWork = false
  private samples = 0
  private ignored = 0
  private last: GovEvent | null = null
  private lastChangeAt = -Infinity
  private lastUpAt = -Infinity
  private lastDownAt = -Infinity
  private resumeUntil = 0
  private struggleSince: number | null = null
  private comfySince: number | null = null
  private noGain = 0
  private pending: { at: number; ivBefore: number } | null = null

  constructor(o: { level: Level; cap: Level; now: number; onChange: (e: GovEvent) => void }) {
    this.lvl = o.level
    this.cap = o.cap
    this.start = o.now
    this.onChange = o.onChange
  }

  get level(): Level {
    return this.lvl
  }

  snapshot(): GovSnapshot {
    return { level: this.lvl, cap: this.cap, forced: this.forced, frozen: this.frozen, avgIv: this.avgIv, avgWork: this.avgWork, fps: this.avgIv > 0 ? 1000 / this.avgIv : 0, last: this.last, samples: this.samples, ignored: this.ignored }
  }

  private ema(iv: number | null, work: number) {
    this.avgWork = this.hasWork ? this.avgWork + (work - this.avgWork) * ALPHA : work
    this.hasWork = true
    if (iv !== null) {
      this.avgIv = this.hasIv ? this.avgIv + (iv - this.avgIv) * ALPHA : iv
      this.hasIv = true
    }
  }

  private change(to: Level, reason: string, now: number) {
    const e: GovEvent = { from: this.lvl, to, reason, at: now }
    this.lvl = to
    this.last = e
    this.lastChangeAt = now
    this.struggleSince = this.comfySince = null
    this.onChange(e)
  }

  /** Restarts the warm-up window at `now` (the reveal: the loader's preload work is over, but the first seconds on screen hitch too). */
  restart(now: number): void {
    this.start = now
    this.struggleSince = this.comfySince = null
  }

  /** `force(null)` hands control back to the automatic mode from the current level. */
  force(l: Level | null, now: number): void {
    if (l === null) {
      this.forced = false
      this.frozen = false
      this.noGain = 0
      this.pending = null
      this.lastChangeAt = now
      this.struggleSince = this.comfySince = null
      return
    }
    this.forced = true
    this.pending = null
    if (l !== this.lvl) this.change(l, 'forzada', now)
  }

  sample(s: { now: number; iv: number | null; work: number }): void {
    const { now, iv, work } = s
    this.samples++
    if (this.forced || this.frozen) {
      this.ema(iv !== null && iv > SPIKE_MS ? null : iv, work)
      return
    }
    if (iv !== null && iv > RESUME_GAP_MS) this.resumeUntil = now + RESUME_IGNORE_MS
    if (now - this.start < WARMUP_MS || (iv !== null && iv > RESUME_GAP_MS) || now < this.resumeUntil || (iv !== null && iv > SPIKE_MS) || now - this.lastChangeAt < AFTER_CHANGE_MS) {
      this.ignored++
      return
    }
    this.ema(iv, work)
    const capped = iv === null

    // did the last drop help? (only meaningful when the interval is what we measure)
    if (this.pending && !capped && now - this.pending.at >= COOLDOWN_MS) {
      const improved = this.avgIv <= this.pending.ivBefore * (1 - GAIN_MIN)
      this.pending = null
      this.noGain = improved ? 0 : this.noGain + 1
      if (this.noGain >= 2) {
        this.frozen = true
        if (this.lvl < this.cap) this.change((this.lvl + 1) as Level, 'sin mejora: límite del navegador o de la pantalla', now)
        else this.last = { from: this.lvl, to: this.lvl, reason: 'sin mejora: límite del navegador o de la pantalla', at: now }
        return
      }
    }

    const struggle = capped ? this.avgWork > DOWN_WORK : this.avgIv > DOWN_IV || this.avgWork > DOWN_WORK
    const comfy = capped ? this.avgWork < UP_WORK_CAPPED : this.avgIv < UP_IV && this.avgWork < UP_WORK
    this.struggleSince = struggle ? this.struggleSince ?? now : null
    this.comfySince = comfy ? this.comfySince ?? now : null

    if (this.struggleSince !== null && now - this.struggleSince >= DOWN_HOLD_MS && this.lvl > 0 && now - this.lastChangeAt >= COOLDOWN_MS) {
      const from = this.lvl
      const ivBefore = this.avgIv
      if (now - this.lastUpAt < FLIP_MS) this.cap = (from - 1) as Level
      this.lastDownAt = now
      this.change((from - 1) as Level, `${Math.round(this.avgIv > 0 ? 1000 / this.avgIv : 0)} fps / ${Math.round(this.avgWork)} ms`, now)
      this.pending = capped ? null : { at: now, ivBefore }
      return
    }
    if (this.comfySince !== null && now - this.comfySince >= UP_HOLD_MS && this.lvl < this.cap && now - this.lastDownAt >= UP_AFTER_DOWN_MS && now - this.lastChangeAt >= COOLDOWN_MS) {
      this.lastUpAt = now
      this.pending = null
      this.change((this.lvl + 1) as Level, `${Math.round(this.avgIv > 0 ? 1000 / this.avgIv : 0)} fps / ${Math.round(this.avgWork)} ms`, now)
    }
  }
}
