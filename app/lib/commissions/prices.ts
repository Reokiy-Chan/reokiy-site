import type { Field, Opt, TypeConfig } from './types'

// The owner's price edits, validated. Only ids that already exist are touched and only whole cents in a sane range are accepted;
// anything else is ignored (a missing id) or rejected (a bad number), never half-applied.
const MAX = 10_000_000
export const cents = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= MAX ? v : null)

export type PriceResult<T> = { ok: true; value: T } | { ok: false; error: string }

/** option prices by id: [{ id, priceCents }] */
export function applyOptionPrices(opts: Opt[], patch: unknown): PriceResult<Opt[]> {
  if (!Array.isArray(patch)) return { ok: false, error: 'prices are a list' }
  const out = opts.map((o) => ({ ...o }))
  for (const p of patch) {
    const o = out.find((x) => x.id === p?.id)
    if (!o) continue
    const c = cents(p.priceCents)
    if (c === null) return { ok: false, error: 'a price is whole cents, 0 or more' }
    o.priceCents = c
  }
  return { ok: true, value: out }
}

/** field prices of one type: [{ id, eachCents?, priceCents?, options?: [{ id, priceCents }] }] */
export function applyFieldPrices(t: TypeConfig, patch: unknown): PriceResult<TypeConfig['steps']> {
  if (!Array.isArray(patch)) return { ok: false, error: 'fields are a list' }
  const steps = t.steps.map((s) => ({ ...s, fields: s.fields.map((f): Field => ({ ...f })) }))
  for (const p of patch) {
    const f = steps.flatMap((s) => s.fields).find((x) => x.id === p?.id)
    if (!f) continue
    if (p.eachCents !== undefined && f.number) {
      const c = cents(p.eachCents)
      if (c === null) return { ok: false, error: 'a price is whole cents, 0 or more' }
      f.number = { ...f.number, eachCents: c }
    }
    if (p.priceCents !== undefined && f.kind === 'checkbox') {
      const c = cents(p.priceCents)
      if (c === null) return { ok: false, error: 'a price is whole cents, 0 or more' }
      f.priceCents = c
    }
    if (p.options !== undefined && f.options) {
      const r = applyOptionPrices(f.options, p.options)
      if (!r.ok) return r
      f.options = r.value
    }
  }
  return { ok: true, value: steps }
}
