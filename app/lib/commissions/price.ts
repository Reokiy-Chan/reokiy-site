import { sniff, URL_RE } from './links'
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
export function priceLines(cfg: ShopConfig, d: Draft, booth: Record<string, number | null>): Line[] {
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
  return out
}

export const totalCents = (lines: Line[]): number => lines.reduce((s, l) => s + l.cents, 0)

/** why a value does not fit its field, or null */
function fieldError(f: Field, v: unknown): string | null {
  if (empty(v)) return f.required ? `${f.label} is required` : null
  const bad = (m: string) => `${f.label}: ${m}`
  const okLink = (x: unknown) => { const l = typeof x === 'string' ? sniff(x.trim()) : null; return !!l && (!f.accept || f.accept.includes(l.kind)) }
  switch (f.kind) {
    case 'text': case 'date': case 'file': return typeof v === 'string' ? null : bad('expected text')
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
    case 'links': return Array.isArray(v) && v.every(okLink) ? null : bad('that link is not accepted here')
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

export function validateDraft(cfg: ShopConfig, d: Draft): { ok: true } | { ok: false; error: string; field?: string } {
  const t = typeOf(cfg, d)
  if (!t) return { ok: false, error: 'pick what you want first', field: 'type' }
  if (!d.idea.trim()) return { ok: false, error: 'tell her about it', field: 'idea' }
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
