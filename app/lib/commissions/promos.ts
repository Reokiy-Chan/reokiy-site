import type { Promo } from './types'

// Promotions: the pure rules. What is running, how much it takes off, what the admin may save.

export const isLive = (p: Promo, now: number): boolean => p.enabled && (p.start === null || now >= p.start) && (p.end === null || now < p.end)
/** what visitors may see: only running promotions, no ids of the codes system, no gift image, no use limits. The code only when a popup hands it out */
export const toPublicPromos = (promos: Promo[] | undefined, now: number): Promo[] =>
  (promos ?? []).filter((p) => isLive(p, now)).map((p) => ({ id: p.id, name: p.name, enabled: true, kind: p.kind, value: p.value, mode: p.mode, types: p.types, start: p.start, end: p.end, code: p.popup ? p.code : '', image: '', maxUses: null, popup: p.popup }))
const covers = (p: Promo, typeKey: string) => p.types.length === 0 || p.types.includes(typeKey)

/** the best automatic promotion for this type and subtotal, or null. They do not stack; it never takes more than the subtotal */
export function autoDiscount(promos: Promo[], typeKey: string, subtotalCents: number, now: number): { cents: number; promo: Promo } | null {
  let best: { cents: number; promo: Promo } | null = null
  for (const p of promos) {
    if ((p.kind !== 'percent' && p.kind !== 'fixed') || p.mode !== 'auto' || !isLive(p, now) || !covers(p, typeKey)) continue
    const off = Math.min(Math.max(0, p.kind === 'percent' ? Math.round((subtotalCents * p.value) / 100) : p.value), subtotalCents)
    if (off > 0 && (!best || off > best.cents)) best = { cents: off, promo: p }
  }
  return best
}

/** a list price with the running promotion applied: { was, to } in cents, or null when none applies */
export function discountedPrice(promos: Promo[], typeKey: string, baseCents: number, now: number): { was: number; to: number; promo: Promo } | null {
  const d = autoDiscount(promos, typeKey, baseCents, now)
  return d ? { was: baseCents, to: baseCents - d.cents, promo: d.promo } : null
}

/** a code that belongs to a promotion that is off, not started or over cannot be used */
export function promoBlocks(promos: Promo[], code: string, now: number): boolean {
  const c = code.trim().toLowerCase()
  return !!c && promos.some((p) => p.code !== '' && p.code.toLowerCase() === c && !isLive(p, now))
}

export const CODE_RE = /^[A-Z0-9][A-Z0-9-]{3,31}$/

type Parsed = { ok: true; promo: Promo } | { ok: false; error: string }

/** the admin's promotion, checked. Unknown fields are dropped; the id and the code id are kept from `old` */
export function parsePromo(raw: unknown, typeKeys: string[], old?: Promo): Parsed {
  const b = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const bad = (error: string): Parsed => ({ ok: false, error })
  const name = typeof b.name === 'string' ? b.name.trim().slice(0, 60) : ''
  if (!name) return bad('a promotion needs a name')
  const kind = b.kind
  if (kind !== 'percent' && kind !== 'fixed' && kind !== 'gift' && kind !== 'welcome') return bad('unknown kind')
  let value = 0
  if (kind === 'percent') {
    value = Number(b.value)
    if (!Number.isInteger(value) || value < 1 || value > 100) return bad('percent is 1 to 100')
  }
  if (kind === 'fixed') {
    value = Number(b.value)
    if (!Number.isInteger(value) || value < 1 || value > 10_000_000) return bad('the discount is whole cents, 1 or more')
  }
  const mode: Promo['mode'] = kind === 'gift' ? 'code' : kind === 'welcome' ? 'auto' : b.mode === 'code' ? 'code' : 'auto'
  const types = Array.isArray(b.types) ? b.types.filter((t): t is string => typeof t === 'string') : []
  if (types.some((t) => !typeKeys.includes(t))) return bad('unknown commission type')
  const time = (v: unknown): number | null | undefined => (v === null || v === undefined || v === '' ? null : typeof v === 'number' && Number.isFinite(v) ? v : undefined)
  const start = time(b.start)
  const end = time(b.end)
  if (start === undefined || end === undefined) return bad('bad date')
  if (start !== null && end !== null && end <= start) return bad('it must end after it starts')
  const hasCode = mode === 'code'
  const code = hasCode && typeof b.code === 'string' ? b.code.trim().toUpperCase() : ''
  if (hasCode && !CODE_RE.test(code)) return bad('the code is 4 to 32 letters, numbers or dashes')
  if (hasCode && kind !== 'gift' && types.length > 1) return bad('a code covers one type or all of them')
  const image = kind === 'gift' && typeof b.image === 'string' ? b.image.trim().slice(0, 500) : ''
  if (kind === 'gift' && !/^(https?:\/\/|\/(?!\/))/i.test(image)) return bad('a gift needs an image link')
  let maxUses: number | null = null
  if (hasCode && b.maxUses !== null && b.maxUses !== undefined && b.maxUses !== '') {
    maxUses = Number(b.maxUses)
    if (!Number.isInteger(maxUses) || maxUses < 1 || maxUses > 1_000_000) return bad('uses is a whole number, or empty for unlimited')
  }
  const pop = b.popup as { title?: unknown; body?: unknown } | null | undefined
  const popup =
    pop && typeof pop === 'object' && typeof pop.title === 'string' && pop.title.trim()
      ? { title: pop.title.trim().slice(0, 80), body: (typeof pop.body === 'string' ? pop.body : '').trim().slice(0, 400) }
      : null
  if (kind === 'welcome' && !popup) return bad('a welcome promotion needs its popup text')
  const promo: Promo = { id: old?.id ?? crypto.randomUUID(), name, enabled: b.enabled !== false, kind, value, mode, types, start, end, code, image, maxUses, popup }
  if (old?.codeId) promo.codeId = old.codeId
  return { ok: true, promo }
}
