import { store } from './store'
import { getConfig } from './config'
import { withLock } from './lock'
import { boothItem, toEurCents } from './booth'
import { priceLines, pricedBoothIds, totalCents, validateDraft } from './price'
import { clearDraft } from './drafts'
import { claimRefs } from './files'
import { consumeCode, previewDiscount } from '../codes'
import { AVATAR_PUBLIC_DAYS } from './deadlines'
import type { Draft, Line, ShopConfig } from './types'

export type Pay = { cents: number; paid: boolean; claimed?: boolean; paidAt?: number; method?: string }
export type Pin = { x: number; y: number; s: number }
export type Msg = { from: 'client' | 'owner'; text: string; at: number; images?: string[]; pins?: Pin[]; discordId?: string }
export type Preview = { id: string; kind: 'image' | 'video'; at: number }
/** act: the thing she performs on the order page for this event (a status's act, or one of the Status acts by name) */
export type Ev = { at: number; text: string; status?: string; act?: string }
export type Order = {
  id: string; number: number; clientId: string; client: { name: string; avatar: string | null }
  type: string; draft: Draft; lines: Line[]; totalCents: number; status: string
  quote?: { cents: number; state: 'sent' | 'accepted' | 'declined' }
  payments: { deposit: Pay; rest: Pay }; thread: Msg[]; previews: Preview[]; rounds: number
  delivery?: { codeId: string; redeemedAt?: number }; loved?: number; createdAt: number; events: Ev[]; skipLine: boolean
}
export type Ban = { until: number | null }
export type Verdict = 'ok' | 'closed' | 'full' | 'banned' | 'limit'

/** the pure gate rule */
export function canOrder(cfg: ShopConfig, s: { activeCount: number; clientActive: number; banned: Ban | null; open: boolean }): Verdict {
  if (s.banned) return 'banned'
  if (s.clientActive >= cfg.capacity.perClient) return 'limit'
  if (!s.open) return 'closed'
  if (s.activeCount >= cfg.capacity.max) return 'full'
  return 'ok'
}

export const listOrders = async (): Promise<Order[]> => Object.values(await store.hgetall<Order>('orders'))

const waitingQuote = (cfg: ShopConfig, o: Order) => cfg.types.find((t) => t.key === o.type)?.pricing === 'quote' && o.quote?.state !== 'accepted'
const activeStatus = (cfg: ShopConfig, o: Order) => !!cfg.statuses.find((s) => s.id === o.status)?.active
/** counts as a slot: an active status, and not a quote still waiting for the client */
export const takesSlot = (cfg: ShopConfig, o: Order) => activeStatus(cfg, o) && !waitingQuote(cfg, o)

/** the order of the line: skip-the-line orders that have not started first, everything else first in, first out */
export function lineUp(cfg: ShopConfig, orders: Order[]): Order[] {
  const workAt = cfg.statuses.findIndex((s) => s.act === 'push')
  const started = (o: Order) => workAt >= 0 && cfg.statuses.findIndex((s) => s.id === o.status) >= workAt
  const jumps = (o: Order) => Number(o.skipLine && !started(o))
  return orders.filter((o) => takesSlot(cfg, o)).sort((a, b) => jumps(b) - jumps(a) || a.createdAt - b.createdAt)
}

/** days until a new order of this type is done: set by hand, or the recent average times the orders ahead plus one */
export function estimateDays(cfg: ShopConfig, orders: Order[], type: string, ahead: number): number {
  if (type === 'edit') return AVATAR_PUBLIC_DAYS
  const e = cfg.capacity.estimate
  if (e !== 'auto') return e[type] ?? 7
  const done = new Set(cfg.statuses.filter((s) => s.finished).map((s) => s.id))
  const days = orders.filter((o) => o.type === type).flatMap((o) => { const f = o.events.find((x) => x.status && done.has(x.status)); return f ? [{ at: f.at, d: (f.at - o.createdAt) / 86400000 }] : [] })
    .sort((a, b) => b.at - a.at).slice(0, 10).map((x) => x.d)
  const avg = days.length ? days.reduce((s, x) => s + x, 0) / days.length : 7
  return Math.max(1, Math.ceil(avg * (ahead + 1)))
}

export async function getBan(clientId: string): Promise<Ban | null> {
  const b = await store.hget<Ban>('banned', clientId)
  return b && (b.until === null || b.until > Date.now()) ? b : null
}

/* waitlist: first in, first out. n is a counter, so two joins in the same millisecond still have an order */
type Wait = { joinedAt: number; n: number }
const waitlist = () => store.hgetall<Wait>('waitlist')
const placeIn = (all: Record<string, Wait>, id: string) => (all[id] ? Object.values(all).filter((w) => w.n <= all[id].n).length : null)
export async function waitlistPlace(clientId: string): Promise<number | null> {
  return placeIn(await waitlist(), clientId)
}
export async function joinWaitlist(clientId: string): Promise<number> {
  const all = await waitlist()
  if (!all[clientId]) await store.hset('waitlist', clientId, { joinedAt: Date.now(), n: await store.incr('waitseq') } satisfies Wait)
  return (await waitlistPlace(clientId)) ?? 1
}
export const leaveWaitlist = (clientId: string) => store.hdel('waitlist', clientId)

export type GateInfo = { state: Verdict | 'waiting'; slots: { taken: number; max: number }; waiting: number; place: number | null; until: number | null; estimate: number; order: number | null; open: boolean }
/** what the client sees before the configurator */
export async function gateInfo(cfg: ShopConfig, clientId: string | null, snapshot = listOrders()): Promise<GateInfo> {
  const [orders, ban, wl] = await Promise.all([snapshot, clientId ? getBan(clientId) : null, waitlist()])
  const taken = orders.filter((o) => takesSlot(cfg, o)).length
  const own = clientId ? orders.filter((o) => o.clientId === clientId && activeStatus(cfg, o)) : []
  const v = canOrder(cfg, { activeCount: taken, clientActive: own.length, banned: ban, open: cfg.capacity.open })
  const place = clientId ? placeIn(wl, clientId) : null
  return {
    state: (v === 'closed' || v === 'full') && place !== null ? 'waiting' : v,
    slots: { taken, max: cfg.capacity.max }, waiting: Object.keys(wl).length, place, until: ban?.until ?? null,
    open: cfg.capacity.open, estimate: estimateDays(cfg, orders, cfg.types[0]?.key ?? '', 0), order: own.sort((a, b) => b.createdAt - a.createdAt)[0]?.number ?? null,
  }
}

/** the price lines of a draft, with the booth prices read now */
export async function priceDraft(cfg: ShopConfig, draft: Draft): Promise<Line[]> {
  const booth: Record<string, number | null> = {}
  for (const id of pricedBoothIds(cfg, draft)) { const it = await boothItem(id); booth[id] = it?.priceJpy == null ? null : toEurCents(it.priceJpy, cfg.jpyToEur) }
  return priceLines(cfg, draft, booth)
}

export type SubmitResult =
  | { ok: true; id: string; number: number; waitlisted: false; ahead: number; estimate: number }
  | { ok: true; waitlisted: true; place: number }
  | { ok: false; error: string }

/** the one way an order is created: validated, priced here, and the slot taken under a lock */
export async function submitOrder(clientId: string, draft: Draft, who: { name: string; avatar: string | null } = { name: clientId, avatar: null }): Promise<SubmitResult> {
  const cfg = await getConfig()
  const v = validateDraft(cfg, draft)
  if (!v.ok) return { ok: false, error: v.error }
  const t = cfg.types.find((x) => x.key === draft.type)!
  const lines = await priceDraft(cfg, draft)
  let total = totalCents(lines)
  let codeId = ''
  if (draft.code) {
    const p = await previewDiscount(draft.code, t.key, total)
    if (!p.ok) return { ok: false, error: p.error === 'wrong_type' ? 'that code is for another kind of commission' : p.error === 'used' ? 'that code was already used' : 'that code does not exist' }
    codeId = p.id; lines.push(p.line); total = totalCents(lines)
  }

  return withLock('slots', async (): Promise<SubmitResult> => {
    const orders = await listOrders()
    const quote = t.pricing === 'quote' // a quote waits for her price and takes no slot yet
    const verdict = canOrder(cfg, {
      activeCount: quote ? 0 : orders.filter((o) => takesSlot(cfg, o)).length,
      clientActive: orders.filter((o) => o.clientId === clientId && activeStatus(cfg, o)).length,
      banned: await getBan(clientId), open: cfg.capacity.open,
    })
    if (verdict === 'full') return { ok: true, waitlisted: true, place: await joinWaitlist(clientId) }
    if (verdict !== 'ok') return { ok: false, error: verdict === 'closed' ? 'the shop is closed right now' : verdict === 'banned' ? 'you can not order right now' : 'you already have an order in the works' }
    if (codeId && !(await consumeCode(codeId))) return { ok: false, error: 'that code was already used' } // last: nothing can fail after it is spent
    const number = 42 + (await store.incr('seq'))
    draft = { ...draft, refs: await claimRefs(clientId, draft.refs, String(number)) } // only the client's own uploads count
    const first = cfg.statuses[0]?.id ?? 'new'
    const half = Math.ceil(total / 2)
    const now = Date.now()
    const order: Order = {
      id: String(number), number, clientId, client: who, type: t.key, draft, lines, totalCents: total, status: first,
      payments: { deposit: { cents: half, paid: false }, rest: { cents: total - half, paid: false } },
      thread: [], previews: [], rounds: 0, createdAt: now, events: [{ at: now, text: 'order sent', status: first }],
      skipLine: draft.extras.some((x) => t.extras.find((e) => e.id === x)?.skipLine),
    }
    await store.hset('orders', order.id, order)
    await leaveWaitlist(clientId)
    await clearDraft(clientId)
    const ahead = Math.max(0, lineUp(cfg, [...orders, order]).findIndex((o) => o.id === order.id))
    return { ok: true, id: order.id, number, waitlisted: false, ahead, estimate: estimateDays(cfg, orders, t.key, ahead) }
  })
}
