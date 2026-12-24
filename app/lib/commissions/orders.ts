import { store } from './store'
import { withLock } from './lock'
import { getConfig } from './config'
import { priceDraft, joinWaitlist, waitlistPlace, lineUp, estimateDays, takesSlot, listOrders as allOrders, type Ev, type Msg, type Order } from './queue'
import { totalCents, validateDraft } from './price'
import { claimRefs } from './files'
import { getCode, getCodeByString } from '../codes'
import type { Draft, ShopConfig } from './types'
import { avatarDeadlines } from './deadlines'

export type { Ev, Msg, Order }
export const ROUNDS_INCLUDED = 2

export const getOrder = (id: string) => store.hget<Order>('orders', id)
export async function listOrders(filter?: (o: Order) => boolean): Promise<Order[]> {
  const all = await allOrders()
  return filter ? all.filter(filter) : all
}
/** read, change and write one order under its own lock; null when it does not exist */
export function patchOrder(id: string, fn: (o: Order) => Order): Promise<Order | null> {
  return withLock('order:' + id, async () => {
    const o = await getOrder(id)
    if (!o) return null
    const n = fn(o)
    await store.hset('orders', id, n)
    return n
  })
}
/** thrown inside a patchOrder callback to refuse the change: the lock is released and nothing is written */
export class Refused extends Error {}
export const addMessage = (id: string, msg: Msg) => patchOrder(id, (o) => ({ ...o, thread: [...o.thread, msg].slice(-500) }))
export const withEvent = (o: Order, text: string, act?: string, status?: string): Order => ({ ...o, events: [...o.events, { at: Date.now(), text, ...(status ? { status } : {}), ...(act ? { act } : {}) }].slice(-200) })

/** the total follows the lines; the deposit and the rest are each half of it (a deposit already paid stays as it was) */
export function retotal(o: Order): Order {
  const total = totalCents(o.lines)
  const dep = o.payments.deposit.paid ? o.payments.deposit.cents : Math.ceil(total / 2)
  return { ...o, totalCents: total, payments: { deposit: { ...o.payments.deposit, cents: dep }, rest: { ...o.payments.rest, cents: total - dep } } }
}

/** A quote is the final price for the requested work, including the selected extras. */
function quotedTotal(o: Order, cents: number): Order {
  return retotal({ ...o, lines: [{ label: 'quote', cents }] })
}

/* what the client has seen: a timestamp per order and client */
const seenKey = (id: string, clientId: string) => `${id}:${clientId}`
const lastSeen = async (id: string, clientId: string) => (await store.hget<number>('seen', seenKey(id, clientId))) ?? 0
/** the events since the last visit, without marking them */
export async function unseen(o: Order, clientId: string): Promise<Ev[]> {
  const at = await lastSeen(o.id, clientId)
  return o.events.filter((e) => e.at > at)
}
/** the events since the last visit; they are marked seen */
export async function seen(o: Order, clientId: string): Promise<Ev[]> {
  const news = await unseen(o, clientId)
  if (news.length) await store.hset('seen', seenKey(o.id, clientId), news[news.length - 1].at)
  return news
}

export type ActiveOrderSummary = { id: string; number: number; what: string; status: string; step: number; of: number; news: number }

/** Only open orders belong in the customer's account and order picker. */
export async function activeOrderSummaries(cfg: ShopConfig, orders: Order[], clientId: string): Promise<ActiveOrderSummary[]> {
  const steps = cfg.statuses.filter((s) => s.id !== 'cancelled')
  return Promise.all(orders
    .filter((o) => o.clientId === clientId && o.status !== 'cancelled' && !steps.find((s) => s.id === o.status)?.finished)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map(async (o) => {
      const at = steps.findIndex((s) => s.id === o.status)
      return {
        id: o.id, number: o.number,
        what: cfg.types.find((t) => t.key === o.type)?.name ?? o.type,
        status: steps[at]?.label ?? o.status,
        step: at + 1, of: steps.length,
        news: (await unseen(o, clientId)).length,
      }
    }))
}

/** Prefer a current order, while keeping cancelled orders accessible when they are the only history. */
export async function latestOrder(clientId: string): Promise<Order | null> {
  const mine = (await listOrders((o) => o.clientId === clientId)).sort((a, b) => Number(a.status === 'cancelled') - Number(b.status === 'cancelled') || b.createdAt - a.createdAt)
  return mine[0] ?? null
}

/** an accepted quote takes a slot, or joins the waitlist when none is free */
export async function claimSlot(cfg: ShopConfig, id: string, expectedCents: number): Promise<{ ok: true; place?: number } | { ok: false; error: string }> {
  return withLock('slots', async () => {
    const o = await getOrder(id)
    if (!o) return { ok: false as const, error: 'not found' }
    if (o.quote?.state !== 'sent' || o.quote.cents !== expectedCents || o.status === 'cancelled') return { ok: false as const, error: 'the quote changed, open it again' }
    if ((await listOrders((x) => takesSlot(cfg, x))).length >= cfg.capacity.max) return { ok: true as const, place: await joinWaitlist(o.clientId) }
    try {
      const accepted = await patchOrder(id, (x) => {
        const quote = x.quote
        if (quote?.state !== 'sent' || quote.cents !== expectedCents || x.status === 'cancelled') throw new Refused('the quote changed, open it again')
        return withEvent(quotedTotal({ ...x, quote: { ...quote, state: 'accepted' } }, quote.cents), 'you accepted the quote')
      })
      if (!accepted) return { ok: false as const, error: 'not found' }
    } catch (error) {
      if (error instanceof Refused) return { ok: false as const, error: error.message }
      throw error
    }
    return { ok: true as const }
  })
}

/** the fields of an order the client may change while it is still new; the type and the code stay */
export async function editOrder(cfg: ShopConfig, id: string, draft: Draft): Promise<{ ok: true } | { ok: false; error: string }> {
  const cur = await getOrder(id)
  if (!cur) return { ok: false, error: 'not found' }
  const locked = (o: Order) => o.status !== cfg.statuses[0]?.id || o.payments.deposit.paid || !!o.payments.deposit.claimed || o.quote?.state === 'accepted'
  if (locked(cur)) return { ok: false, error: 'it is locked now, ask her in the chat' }
  const next: Draft = { ...draft, type: cur.type, code: cur.draft.code }
  const legacyLicense = cur.type === 'edit' && next.values.license === cur.draft.values.license && (next.values.license === 'creator' || !next.values.license)
  const v = validateDraft(cfg, legacyLicense ? { ...next, values: { ...next.values, license: 'personal' } } : next)
  if (!v.ok) return { ok: false, error: v.error }
  const lines = await priceDraft(cfg, next)
  const own = new Set(cur.draft.refs)
  const mine = next.refs.filter((r) => own.has(r))
  next.refs = [...mine, ...(await claimRefs(cur.clientId, next.refs.filter((r) => !own.has(r)), id))]
  const t = cfg.types.find((x) => x.key === cur.type)
  const sub = totalCents(lines)
  const stored = cur.lines.find((l) => l.label.startsWith('code '))
  const dc = stored ? (await getCodeByString(stored.label.slice(5)))?.discount : undefined // already spent: only its terms are read
  try {
    await patchOrder(id, (o) => {
      if (locked(o)) throw new Refused('it is locked now, ask her in the chat') // re-checked under the lock
      const code = o.lines.find((l) => l.label.startsWith('code '))
      const off = !code ? 0 : dc ? (dc.cents ?? Math.round(sub * (dc.percent ?? 0) / 100)) : -code.cents
      const all = code ? [...lines, { ...code, cents: -Math.min(Math.max(0, off), sub) }] : lines
      return withEvent(retotal({ ...o, draft: next, lines: all, skipLine: next.extras.some((x) => t?.extras.find((e) => e.id === x)?.skipLine) }), 'you edited your order')
    })
  } catch (e) {
    if (e instanceof Refused) return { ok: false, error: e.message }
    throw e
  }
  return { ok: true }
}

/** what the popup needs: the order, her place in line, the estimate, and the delivery code once it exists */
export async function orderView(cfg: ShopConfig, o: Order) {
  const orders = await allOrders()
  const line = lineUp(cfg, orders)
  const at = line.findIndex((x) => x.id === o.id)
  const [code, waitlist] = await Promise.all([
    o.delivery ? getCode(o.delivery.codeId) : null,
    o.quote?.state === 'sent' && o.status !== 'cancelled' ? waitlistPlace(o.clientId) : null,
  ])
  return {
    order: { ...(o.quote?.state === 'sent' ? quotedTotal(o, o.quote.cents) : o), delivery: undefined },
    spot: at >= 0 ? at + 1 : null,
    waitlist,
    slotAvailable: line.length < cfg.capacity.max,
    statuses: cfg.statuses,
    payMethods: cfg.payMethods,
    eta: at >= 0 ? estimateDays(cfg, orders, o.type, at) : null,
    customerDeadline: avatarDeadlines(o)?.customer ?? null,
    delivery: code ? { code: code.code, redeemed: !!o.delivery?.redeemedAt, reward: o.delivery?.redeemedAt ? { type: code.rewardType, content: code.rewardContent, title: code.rewardTitle ?? '' } : null } : null,
  }
}
