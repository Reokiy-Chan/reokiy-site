import { sniff, URL_RE } from './links'
import { autoDiscount } from './promos'
import type { Draft, Field, Line, ShopConfig, TypeConfig } from './types'

const typeOf = (cfg: ShopConfig, d: Draft): TypeConfig | undefined => cfg.types.find((t) => t.key === d.type)
const fields = (t: TypeConfig): Field[] => t.steps.flatMap((s) => s.fields)
const empty = (v: unknown) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : typeof v === 'string' && v ? [v] : [])

/** booth item ids pasted in the idea text, once each, in order */
export function ideaBoothIds(idea: string): string[] {
  const ids: string[] = []
  for (const m of idea.match(URL_RE) ?? []) {
    const l = sniff(m)
    if (l?.kind === 'booth' && l.id && !ids.includes(l.id)) ids.push(l.id)
  }
  return ids
}

/** every line of the price, recomputed from the config. only config ids are read from the draft */
export function priceLines(cfg: ShopConfig, d: Draft, booth: Record<string, number | null>, now = Date.now()): Line[] {
  const t = typeOf(cfg, d)
  if (!t) return []
  const out: Line[] = []
  const n = fields(t).find((f) => f.kind === 'number' && f.number)?.number
  out.push({ label: n ? `base · ${n.included} ${n.unit}` : 'base', cents: t.baseCents })
  for (const f of fields(t)) {
    const v = d.values[f.id]
    if (f.kind === 'number' && f.number) {
      const q = typeof v === 'number' ? v : 0
      if (Number.isFinite(q) && q > f.number.included) out.push({ label: `+${q - f.number.included} ${f.number.unit}`, cents: Math.ceil((q - f.number.included) / f.number.step) * f.number.eachCents })
    } else if (f.kind === 'choice' || f.kind === 'multi') {
      const picked = strs(v)
      for (const o of f.options ?? []) if (o.priceCents && picked.includes(o.id)) out.push({ label: o.label, cents: o.priceCents })
    } else if (f.boothPriced) {
      const ids = new Set(ideaBoothIds(d.idea))
      for (const u of strs(v)) { const id = sniff(u)?.id; if (id && sniff(u)?.kind === 'booth') ids.add(id) }
      for (const id of ids) {
        const c = booth[id]
        out.push(typeof c === 'number' ? { label: `asset · #${id}`, cents: c } : { label: `asset · #${id}`, cents: 0, flag: 'priceUnknown' })
      }
    } else if (f.priceCents && v === true) out.push({ label: f.label, cents: f.priceCents })
  }
  for (const e of t.extras) if (d.extras.includes(e.id)) out.push({ label: e.label, cents: e.priceCents })
  const u = t.rights.usage ? cfg.usage.find((o) => o.id === d.rights.usage) : undefined
  if (u?.priceCents) out.push({ label: `${u.label} use`, cents: u.priceCents })
  const g = cfg.gallery.find((o) => o.id === d.rights.gallery)
  if (g?.priceCents) out.push({ label: 'keep it private', cents: g.priceCents })
  // a running automatic promotion comes off the subtotal (the best one, they do not stack)
  const promo = autoDiscount(cfg.promos ?? [], t.key, totalCents(out), now)
  if (promo) out.push({ label: `promo · ${promo.promo.name}`, cents: -promo.cents })
  return out
}

export const totalCents = (lines: Line[]): number => lines.reduce((s, l) => s + l.cents, 0)

/** why a value does not fit its field, or null */
function fieldError(f: Field, v: unknown): string | null {
  if (empty(v)) return f.required ? `${f.label} is required` : null
  const bad = (m: string) => `${f.label}: ${m}`
  const okLink = (x: unknown) => { const l = typeof x === 'string' ? sniff(x.trim()) : null; return !!l && (!f.accept || f.accept.includes(l.kind)) }
  switch (f.kind) {
    case 'text': case 'date': case 'file': return typeof v === 'string' && v.length <= 500 ? null : bad('expected short text')
    case 'checkbox': return typeof v === 'boolean' ? null : bad('expected yes or no')
    case 'choice': return typeof v === 'string' && !!f.options?.some((o) => o.id === v) ? null : bad('unknown option')
    case 'multi': return Array.isArray(v) && v.every((x) => typeof x === 'string' && f.options?.some((o) => o.id === x)) ? null : bad('unknown option')
    case 'number': {
      const n = f.number
      if (typeof v !== 'number' || !Number.isInteger(v)) return bad('expected a whole number')
      if (n && (v < n.included || v > n.max || (v - n.included) % n.step !== 0)) return bad(`between ${n.included} and ${n.max}`)
      return null
    }
    case 'link': return okLink(v) ? null : bad('that link is not accepted here')
    case 'links': return Array.isArray(v) && v.length <= 20 && v.every(okLink) ? null : bad('that link is not accepted here')
  }
}

/** can she be on step k yet? every earlier step must have what it needs */
export function canReach(cfg: ShopConfig, d: Draft, k: number): boolean {
  const t = typeOf(cfg, d)
  const ok = (i: number): boolean => {
    if (i === 0) return !!t
    if (i === 1) return d.idea.trim() !== ''
    const s = t?.steps[i - 2]
    return !s || s.fields.every((f) => !f.required || fieldError(f, d.values[f.id]) === null)
  }
  const last = t ? t.steps.length + 4 : 1
  for (let i = 0; i < Math.min(k, last + 1); i++) if (!ok(i)) return false
  return true
}

/** every booth id the price reads, once each, in order: the idea's and the priced fields' */
export function pricedBoothIds(cfg: ShopConfig, d: Draft): string[] {
  const t = typeOf(cfg, d)
  const ids = new Set<string>()
  for (const f of t ? fields(t) : []) {
    if (!f.boothPriced) continue
    ideaBoothIds(d.idea).forEach((x) => ids.add(x))
    for (const u of strs(d.values[f.id])) { const l = sniff(u); if (l?.kind === 'booth' && l.id) ids.add(l.id) }
  }
  return [...ids]
}

/** the custom avatar checklist writes "key: answer" lines into the idea; these keys need a real answer */
export const IDEA_REQUIRED = ['eye color', 'hair']
const lineRe = (k: string) => new RegExp(`^[ \\t]*${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[ \\t]*:[ \\t]*(.*)$`, 'im')
/** the answer after "key:" in the idea, '' when the line is empty, null when there is no such line */
export function ideaAnswer(idea: string, key: string): string | null {
  const m = lineRe(key).exec(idea)
  return m ? m[1].trim() : null
}
/** required checklist keys still unanswered. Only once the checklist is in use (a line of it is there), so free-text ideas stay valid */
export function ideaMissing(t: { key: string } | undefined, idea: string): string[] {
  if (t?.key !== 'edit') return []
  return IDEA_REQUIRED.filter((k) => !ideaAnswer(idea, k))
}

export const LIMITS = { idea: 4000, links: 20, booth: 20, refs: 8, short: 80 }

export function validateDraft(cfg: ShopConfig, d: Draft): { ok: true } | { ok: false; error: string; field?: string } {
  const t = typeOf(cfg, d)
  if (!t) return { ok: false, error: 'pick what you want first', field: 'type' }
  if (!d.idea.trim()) return { ok: false, error: 'tell her about it', field: 'idea' }
  const usesList = IDEA_REQUIRED.some((k) => ideaAnswer(d.idea, k) !== null)
  const missing = usesList ? ideaMissing(t, d.idea) : []
  if (missing.length) return { ok: false, error: `tell her the ${missing.join(' and ')}`, field: 'idea' }
  if (d.idea.length > LIMITS.idea) return { ok: false, error: `the idea is too long (${LIMITS.idea} characters at most)`, field: 'idea' }
  if ((d.idea.match(URL_RE) ?? []).length > LIMITS.links) return { ok: false, error: `at most ${LIMITS.links} links in the idea`, field: 'idea' }
  if (pricedBoothIds(cfg, d).length > LIMITS.booth) return { ok: false, error: `at most ${LIMITS.booth} booth items`, field: 'idea' }
  if (d.refs.length > LIMITS.refs) return { ok: false, error: `at most ${LIMITS.refs} references`, field: 'refs' }
  const short: [string, string | undefined][] = [['date', d.date], ['credit', d.rights.credit], ['giftTo', d.rights.giftTo], ['code', d.code]]
  for (const [k, v] of short) if (v && v.length > LIMITS.short) return { ok: false, error: `${k} is too long`, field: k }
  if (d.date && !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) return { ok: false, error: 'that date does not look right', field: 'date' }
  for (const f of fields(t)) {
    const e = fieldError(f, d.values[f.id])
    if (e) return { ok: false, error: e, field: f.id }
  }
  if (d.extras.some((x) => !t.extras.some((e) => e.id === x))) return { ok: false, error: 'unknown extra', field: 'extras' }
  if (t.rights.usage && !cfg.usage.some((o) => o.id === d.rights.usage)) return { ok: false, error: 'pick what it is for', field: 'usage' }
  if (!cfg.gallery.some((o) => o.id === d.rights.gallery)) return { ok: false, error: 'pick if she can post it', field: 'gallery' }
  if (!d.adult) return { ok: false, error: 'you must be 18 or older', field: 'adult' }
  if (!d.terms) return { ok: false, error: 'read and accept the terms', field: 'terms' }
  return { ok: true }
}

export const emptyDraft = (): Draft => ({
  type: null, idea: '', values: {}, refs: [], extras: [], date: '',
  rights: { usage: 'personal', gallery: 'yes', credit: '', gift: false, giftTo: '' }, adult: false, terms: false,
})
/** what a fresh draft of this type starts with: the included amount of its number field */
export function defaultValues(t: TypeConfig): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const f of fields(t)) if (f.kind === 'number' && f.number) out[f.id] = f.number.included
  return out
}
