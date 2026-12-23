import { store } from './store'
import { emptyDraft } from './price'
import type { Draft } from './types'

const KEY = 'drafts'
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')
const strs = (v: unknown, n: number, max: number) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, n).map((x) => x.slice(0, max)) : [])

/** a draft from untrusted json: only the known shape survives */
export function cleanDraft(raw: unknown): Draft | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (JSON.stringify(raw).length > 30_000) return null
  const rt = (r.rights && typeof r.rights === 'object' ? r.rights : {}) as Record<string, unknown>
  const values = r.values && typeof r.values === 'object' && !Array.isArray(r.values) ? (r.values as Record<string, unknown>) : {}
  const d: Draft = {
    type: typeof r.type === 'string' ? r.type.slice(0, 40) : null,
    idea: str(r.idea, 4000),
    values,
    refs: strs(r.refs, 8, 300),
    extras: strs(r.extras, 20, 60),
    date: str(r.date, 10),
    rights: { usage: str(rt.usage, 40), gallery: str(rt.gallery, 40), credit: str(rt.credit, 80), gift: rt.gift === true, giftTo: str(rt.giftTo, 80) },
    adult: r.adult === true,
    terms: r.terms === true,
  }
  if (typeof r.code === 'string' && r.code) d.code = r.code.slice(0, 60)
  return d
}

export async function getDraft(clientId: string): Promise<Draft> {
  const draft = (await store.hget<{ draft: Draft }>(KEY, clientId))?.draft ?? emptyDraft()
  if (draft.type !== 'edit' || draft.values.license !== 'creator') return draft
  const values = { ...draft.values }
  delete values.license
  return { ...draft, values, terms: false }
}
export async function saveDraft(clientId: string, draft: Draft): Promise<void> {
  await store.hset(KEY, clientId, { draft, updatedAt: Date.now() })
}
export async function clearDraft(clientId: string): Promise<void> {
  await store.hdel(KEY, clientId)
}
