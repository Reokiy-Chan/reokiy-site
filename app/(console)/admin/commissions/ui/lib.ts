// Shared bits of the commissions room: the shapes the admin API returns, a small fetch helper, and formatting.
import type { Order } from '@/app/lib/commissions/queue'
import type { ShopConfig, Status, TypeConfig } from '@/app/lib/commissions/types'

export type { Order, ShopConfig, Status, TypeConfig }
export type BoardOrder = Order & { note: string; banned: boolean }
export type Board = {
  shop: { open: boolean; used: number; max: number; waiting: number; bot: string; dmsWaiting?: number; dmsFailed?: number }
  columns: { status: Status; orders: BoardOrder[] }[]
}
export type Detail = {
  order: Order
  note: string
  delivery: { code: string; redeemed: boolean } | null
  client: { id: string; orders: number; last: number; ban: { until: number | null } | null }
}
export type Waiter = { clientId: string; place: number; joinedAt: number; client: { name: string; avatar: string | null } | null }
export type DraftRow = { clientId: string; type: string | null; idea: string; refs: number; updatedAt: number }

export const ROUNDS_INCLUDED = 2 // same number as ROUNDS_INCLUDED in app/lib/commissions/orders.ts (that file is server only)
export const API = '/api/admin/commissions'
export const CANCELLED = 'cancelled'

export type Res = { ok: boolean; error?: string; [k: string]: unknown }
/** json or FormData in, { ok, error } out; a network failure is an answer too, never a throw */
export async function call(url: string, method: 'POST' | 'PATCH' | 'PUT' | 'DELETE', body?: unknown): Promise<Res> {
  const form = typeof FormData !== 'undefined' && body instanceof FormData
  try {
    const r = await fetch(url, { method, headers: form || body === undefined ? undefined : { 'Content-Type': 'application/json' }, body: form ? (body as FormData) : body === undefined ? undefined : JSON.stringify(body) })
    const d = (await r.json().catch(() => null)) as Res | null
    if (!r.ok || !d) return { ok: false, error: d?.error ?? (r.status === 403 ? 'you do not have the commissions permission' : 'that did not work, try again') }
    return d
  } catch {
    return { ok: false, error: 'could not reach the server, try again' }
  }
}

export const eur = (c: number) => { const v = Math.abs(c) / 100; return `${c < 0 ? '-' : ''}€${Number.isInteger(v) ? v : v.toFixed(2)}` }
export const pad = (n: number) => String(n).padStart(4, '0')
export const tag = (n: number) => `#${pad(n)}`
export const day = (t: number) => new Date(t).toLocaleDateString('en', { month: 'short', day: 'numeric' }).toLowerCase()
export const clock = (t: number) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
export const ago = (t: number) => {
  const m = Math.max(0, Math.round((Date.now() - t) / 60000))
  if (m < 60) return `${m || 1} min`
  const h = Math.round(m / 60)
  return h < 48 ? `${h} h` : `${Math.round(h / 24)} days`
}
export const typeName = (cfg: ShopConfig | undefined, key: string) => cfg?.types.find((t) => t.key === key)?.name ?? key

export const waitingQuote = (cfg: ShopConfig | undefined, o: Order) => cfg?.types.find((t) => t.key === o.type)?.pricing === 'quote' && o.quote?.state !== 'accepted'
/** what she should do with this order right now, in one line */
export function nextStep(cfg: ShopConfig | undefined, o: Order): { n: number; text: string } | null {
  if (o.status === 'cancelled') return null
  const dep = o.payments.deposit, rest = o.payments.rest
  const fin = cfg?.statuses.find((s) => s.finished)
  if (o.status === fin?.id) return { n: 6, text: 'delivered. nothing left to do ♡' }
  if (waitingQuote(cfg, o)) {
    if (!o.quote) return { n: 1, text: 'send your price: the lines on the receipt show what the options add up to. type the quote under it and press send. they pay half up front after accepting.' }
    if (o.quote.state === 'declined') return { n: 1, text: `they declined €${(o.quote.cents / 100).toFixed(0)}. send another quote or write to them.` }
    return { n: 1, text: `they have your quote of €${(o.quote.cents / 100).toFixed(0)}. waiting for them to accept it.` }
  }
  if (!dep.paid) return { n: 2, text: `the deposit is €${(dep.cents / 100).toFixed(2)} (half). when the money reaches you, press "mark paid" under payments.${dep.claimed ? ' they say they already paid.' : ''}` }
  if (!o.previews.length) return { n: 3, text: 'deposit received. work on it, then drop a preview in the preview box.' }
  if (!rest.paid) return { n: 4, text: `preview sent. when they pay the rest (€${(rest.cents / 100).toFixed(2)}) press "mark paid".${rest.claimed ? ' they say they already paid.' : ''}` }
  if (!o.delivery) return { n: 5, text: 'paid in full. make the delivery code so the files reach them.' }
  return { n: 6, text: 'delivered. nothing left to do ♡' }
}
export const paidCents = (o: Order) => (o.payments.deposit.paid ? o.payments.deposit.cents : 0) + (o.payments.rest.paid ? o.payments.rest.cents : 0)
export const paidCount = (o: Order) => Number(o.payments.deposit.paid) + Number(o.payments.rest.paid)
/** clients messages after her last one: what is waiting for an answer */
export const unanswered = (o: Order) => { let n = 0; for (let i = o.thread.length - 1; i >= 0 && o.thread[i].from === 'client'; i--) n++; return n }
/** a reference is a stored file id (long) or one of the seed photos */
export const refUrl = (r: string, i: number) => (r.length > 8 ? `/api/c/files/${r}` : `/images/journey/bg${(i % 7) + 1}.webp`)

/** what the client filled in, as label and value pairs: every field of the type's steps, with option ids turned into labels */
export function facts(o: Order, cfg: ShopConfig | undefined): [string, string][] {
  const t = cfg?.types.find((x) => x.key === o.type)
  const out: [string, string][] = []
  for (const f of t?.steps.flatMap((s) => s.fields) ?? []) {
    if (f.showIf && o.draft.values[f.showIf.id] !== f.showIf.is) continue
    const v = o.draft.values[f.id]
    const lab = (id: string) => f.options?.find((x) => x.id === id)?.label ?? id
    let s = ''
    if (f.kind === 'number') s = String(typeof v === 'number' ? v : f.number?.included ?? '')
    else if (f.kind === 'multi' && Array.isArray(v)) s = v.map((x) => lab(String(x))).join(', ')
    else if (f.kind === 'choice' && typeof v === 'string') s = lab(v)
    else if (f.kind === 'links' && Array.isArray(v)) s = v.map(String).join('\n')
    else if (f.kind === 'checkbox') s = v ? 'yes' : ''
    else if (typeof v === 'string') s = v
    if (s) out.push([f.label, s])
  }
  const r = o.draft.rights
  const opt = (list: { id: string; label: string }[] | undefined, id: string) => list?.find((x) => x.id === id)?.label ?? id
  if (t?.rights.usage && r.usage) out.push(['usage', opt(cfg?.usage, r.usage)])
  if (t?.rights.usage && r.gallery) out.push(['gallery', opt(cfg?.gallery, r.gallery)])
  if (r.credit) out.push(['credit', r.credit])
  if (r.gift && r.giftTo) out.push(['gift for', r.giftTo])
  const ex = o.draft.extras.map((id) => t?.extras.find((e) => e.id === id)?.label ?? id)
  if (ex.length) out.push(['extras', ex.join(', ')])
  if (o.draft.date) out.push(['needed by', o.draft.date])
  return out
}
