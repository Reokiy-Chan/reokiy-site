import { GIVEAWAY_MODELS } from '../../(site)/mascot/models'
import type { Collab, Review, ShopConfig } from './types'

/** the 3D figures a collab can stand in as */
export const COLLAB_MODELS: readonly string[] = GIVEAWAY_MODELS

const blank = { name: '', for: '', days: 0, about: '', shown: false }
/** until something is saved: the two collabs there are models and photos for, hidden, waiting for their names and words */
const DRAFTS: Collab[] = [
  { ...blank, kind: 'custom avatar', model: 'sdive', photos: ['/images/collabs/one-1.webp', '/images/collabs/one-2.webp', '/images/collabs/one-3.webp'] },
  { ...blank, kind: 'custom build', model: 'gfoxy', photos: [] },
]
export const showcaseOf = (c: ShopConfig) => ({ collabs: c.collabs ?? DRAFTS, reviews: c.reviews ?? [] })
/** what visitors get: only what is ticked and complete. Hidden entries never leave the server */
export const publicShowcase = (c: ShopConfig) => {
  const s = showcaseOf(c)
  return { collabs: s.collabs.filter((x) => x.shown && x.name), reviews: s.reviews.filter((x) => x.shown && x.who && x.text) }
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
// a photo of the site, an uploaded one, or (no blob storage: local) a small inline picture. No quotes, spaces or brackets: it ends up inside a css url()
const PHOTO = /^(\/images\/[\w./-]+|https:\/\/[\w.-]+\.public\.blob\.vercel-storage\.com\/[\w./%-]+|data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+)$/
type Parsed<T> = { ok: true; value: T[] } | { ok: false; error: string }

export function parseCollabs(v: unknown): Parsed<Collab> {
  if (!Array.isArray(v) || v.length > 6) return { ok: false, error: 'up to 6 collabs' }
  const out: Collab[] = []
  for (const x of v) {
    const c: Collab = {
      name: text(x?.name, 60), for: text(x?.for, 60), kind: text(x?.kind, 40), about: text(x?.about, 400), shown: x?.shown === true,
      days: Number.isInteger(x?.days) && x.days >= 0 && x.days <= 365 ? x.days : 0,
      model: COLLAB_MODELS.includes(x?.model) ? x.model : '',
      photos: Array.isArray(x?.photos) ? x.photos : [],
    }
    if (c.photos.length > 3 || c.photos.some((p) => typeof p !== 'string' || p.length > 400_000 || !PHOTO.test(p) || p.includes('..'))) return { ok: false, error: 'up to 3 photos, uploaded from here' }
    if (c.shown && !c.name) return { ok: false, error: 'a collab needs a name before it can be shown' }
    out.push(c)
  }
  return { ok: true, value: out }
}

export function parseReviews(v: unknown): Parsed<Review> {
  if (!Array.isArray(v) || v.length > 24) return { ok: false, error: 'up to 24 reviews' }
  const out: Review[] = []
  for (const x of v) {
    const r: Review = {
      who: text(x?.who, 40), what: text(x?.what, 40), text: text(x?.text, 400), shown: x?.shown === true,
      when: typeof x?.when === 'string' && /^\d{4}-\d\d-\d\d$/.test(x.when) ? x.when : '',
      hearts: Number.isInteger(x?.hearts) && x.hearts >= 1 && x.hearts <= 5 ? x.hearts : 5,
    }
    if (r.shown && (!r.who || !r.text)) return { ok: false, error: 'a review needs who wrote it and their words before it can be shown' }
    out.push(r)
  }
  return { ok: true, value: out }
}
