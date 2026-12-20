export interface Track {
  title: string
  cover: string
  /** Playable URL, absent when the track list could not be loaded. */
  src?: string
}

export const ARTIST = 'Mikel · Zelda & Chill (lofi)'
/** The crate holds five sleeves (mockup layout). */
export const CRATE_MAX = 5

/** Covers in crate order. Hand-picked clothed, non-suggestive portraits: the sleeves and the disc label are always on screen. */
const COVERS = ['/images/family/kurumi/01.webp', '/images/family/shiro/03.webp', '/images/family/scarlet/11.webp', '/images/family/shiro/14.webp', '/images/family/scarlet/09.webp']

/** Mockup titles in crate order; used for the sleeves when /api/songs gives nothing, and to order real files. */
const ORDER = ['Fairy Fountain', 'Lost Woods', 'Gerudo Valley', 'Song of Storms', 'Late Night']

export const FALLBACK_TRACKS: Track[] = ORDER.map((title, i) => ({ title, cover: COVERS[i] }))

/** "Zelda & Chill ▸ Lost Woods ▸Mikel Lofi Remix.mp3" -> "Lost Woods". */
export function titleOf(file: string): string {
  const base = file.replace(/\.[^.]+$/, '')
  const parts = base.split('▸').map((s) => s.trim())
  return (parts.length > 1 ? parts[1] : parts[0]).replace(/[)\s]+$/, '') || base
}

/** Files from /api/songs -> sleeves: known titles first (mockup order), the rest alphabetical. */
export function toTracks(files: string[]): Track[] {
  const rank = (t: string) => {
    const i = ORDER.findIndex((o) => o.toLowerCase() === t.toLowerCase())
    return i < 0 ? ORDER.length : i
  }
  return files
    .map((f) => ({ f, title: titleOf(f) }))
    .sort((a, b) => rank(a.title) - rank(b.title) || a.title.localeCompare(b.title))
    .slice(0, CRATE_MAX)
    .map(({ f, title }, i) => ({ title, cover: COVERS[i], src: `/audio/songs/${encodeURIComponent(f)}` }))
}
