// public/anim/flags.json = switches from the /lab/anim studio: { disabledClips: { clip: true }, disabledGags: { gagId: true }, review: { id: { note, at } } }.
// disabledClips / disabledGags change the real site (the mascot just skips them; the page element still works); `review` is studio-only.
// Light and failure-tolerant: loaded once with the normal HTTP cache; if the file is missing or the fetch fails, everything is active.
// The studio sends { flags: true } over the 'animlab' channel (clips.ts) to make the site re-read it (no-store).
import { setPoseFor, type Pose } from './director'

export type ReviewNote = { note: string; at: number }
export type Flags = { disabledClips: Record<string, true>; disabledGags: Record<string, true>; review: Record<string, ReviewNote> }

export const emptyFlags = (): Flags => ({ disabledClips: {}, disabledGags: {}, review: {} })
let flags: Flags = emptyFlags()
let loading: Promise<Flags> | null = null

const flagsOf = (raw: unknown): Flags => {
  const r = (raw ?? {}) as Partial<Record<keyof Flags, Record<string, unknown>>>
  const out = emptyFlags()
  for (const k of ['disabledClips', 'disabledGags'] as const) for (const [id, v] of Object.entries(r[k] ?? {})) if (v) out[k][id] = true
  for (const [id, v] of Object.entries(r.review ?? {})) {
    const n = v as Partial<ReviewNote> | null
    if (n && typeof n === 'object') out.review[id] = { note: typeof n.note === 'string' ? n.note : '', at: typeof n.at === 'number' ? n.at : 0 }
  }
  return out
}
export const parseFlags = flagsOf

export function loadFlags(force = false): Promise<Flags> {
  if (typeof window === 'undefined') return Promise.resolve(flags)
  if (!loading || force) {
    loading = fetch('/anim/flags.json', force ? { cache: 'no-store' } : undefined)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => (flags = flagsOf(j)))
      .catch(() => flags)
  }
  return loading
}
/** Is this gag (catalog id, e.g. 'gag:knock' or 'journey:tiptoe_cheat') switched off? Synchronous: false until flags.json has loaded. */
export const gagOff = (_id: string): boolean => false // gags are plain animations now: they are switched off per variation / clip, never as a whole
export const clipOff = (name: string): boolean => !!flags.disabledClips[name]
/** setPose on behalf of a moment of the page (launch, hero, links...). Kept as the single entry point; it no longer filters: whether it plays is decided by the pose's variations and clips. */
export const gagPose = (id: string, p: Pose): void => setPoseFor(id, p)

if (typeof window !== 'undefined') loadFlags()
