// The Discord bot's side of the site. The bot (services/bot) runs on its own machine and only ever calls /api/bot/*, with a shared secret:
//   it takes the DMs waiting in the queue, tells us the ones Discord refused, sends us what clients write back, and sends a heartbeat on each poll.
import { createHmac, timingSafeEqual } from 'crypto'
import type { NextRequest } from 'next/server'
import { store } from './store'
import { USE_KV } from '../redis'
import { listOrders, patchOrder, withEvent, type Order } from './orders'
import { getConfig } from './config'
import { notifyOwner } from './notify'
import { getOwner } from './watch'
import { getBan } from './queue'
import { withLock } from './lock'

const BEAT_KEY = 'bot-beat'
const ONLINE_MS = 90_000

export type BotDm = { clientId: string; text: string; orderId?: string; embed?: import('./embeds').DmEmbed }

/** true for a fresh, valid signature; false for invalid or replayed requests; null if authentication is not configured. */
export async function botAuth(req: NextRequest): Promise<boolean | null> {
  const secret = process.env.BOT_SHARED_SECRET
  if (!secret || secret.length < 32 || (process.env.VERCEL && !USE_KV)) return null
  const timestamp = req.headers.get('x-bot-timestamp') ?? ''
  const nonce = req.headers.get('x-bot-nonce') ?? ''
  const signature = req.headers.get('x-bot-signature') ?? ''
  if (!/^\d{13}$/.test(timestamp) || Math.abs(Date.now() - Number(timestamp)) > 60_000 || !/^[a-f0-9]{32}$/.test(nonce) || !/^[a-f0-9]{64}$/.test(signature)) return false
  const body = await req.clone().text().catch(() => null)
  if (body === null || Buffer.byteLength(body) > 64 * 1024) return false
  const expected = createHmac('sha256', secret).update(`${req.method}\n${req.nextUrl.pathname}\n${timestamp}\n${nonce}\n${body}`).digest()
  if (!timingSafeEqual(Buffer.from(signature, 'hex'), expected)) return false
  // Keep the nonce reserved throughout the signature's entire acceptance window, including clock skew.
  return !!(await store.lock(`bot-nonce:${nonce}`, 125))
}

export const beat = () => store.set(BEAT_KEY, Date.now())
export async function botStatus(): Promise<{ state: 'online' | 'offline'; since: number | null; waiting: number; failed: number }> {
  const [at, waiting, failed] = await Promise.all([store.get<number>(BEAT_KEY), store.llen('dmq'), store.llen('dm-failed')])
  return { state: at && Date.now() - at < ONLINE_MS ? 'online' : 'offline', since: at ?? null, waiting, failed }
}

const isDone = (cfgStatuses: { id: string; finished?: boolean }[], o: Order) => !!cfgStatuses.find((x) => x.id === o.status)?.finished

export const takeDms = (n = 20) => store.lpop<BotDm>('dmq', Math.min(50, Math.max(1, n)))

/** Discord would not deliver this DM (closed DMs, left the server): the order says so, and the admin sees it */
export async function dmFailed(d: BotDm, reason: string): Promise<void> {
  await store.rpush('dm-failed', { ...d, reason: reason.slice(0, 120), at: Date.now() })
  if (!d.orderId && d.clientId === await getOwner()) await store.set('owner-dm-failure', { recipient: d.clientId, reason: reason.slice(0, 120), at: Date.now() })
  if (d.orderId) await patchOrder(d.orderId, (o) => withEvent(o, 'DM not delivered: ' + reason.slice(0, 80)))
}

/** the orders a DM from this client could be about: theirs and still open */
export async function openOrdersOf(clientId: string): Promise<Order[]> {
  const cfg = await getConfig()
  return (await listOrders((o) => o.clientId === clientId && o.status !== 'cancelled' && !isDone(cfg.statuses, o))).sort((a, b) => b.createdAt - a.createdAt)
}

export type InboundResult = { ok: true; orderId: string; number: number } | { ok: false; reason: 'none' } | { ok: false; reason: 'banned' } | { ok: false; reason: 'choose'; orders: { id: string; number: number; type: string }[] }

/** Ordinary DMs and slash commands share the ownership, ban and duplicate-message checks. */
export async function inbound(clientId: string, text: string, options: { orderId?: string; orderNumber?: number; images?: string[]; discordId?: string } = {}): Promise<InboundResult> {
  const deliver = async (): Promise<InboundResult> => {
    if (await getBan(clientId)) return { ok: false, reason: 'banned' }
    const [cfg, mine] = await Promise.all([getConfig(), listOrders((o) => o.clientId === clientId)])
    const previous = options.discordId && mine.find((o) => o.thread?.some((m) => m.discordId === options.discordId))
    if (previous) return { ok: true, orderId: previous.id, number: previous.number }
    const open = mine.filter((o) => o.status !== 'cancelled' && !isDone(cfg.statuses, o)).sort((a, b) => b.createdAt - a.createdAt)
    if (!open.length) return { ok: false, reason: 'none' }
    const target = options.orderId ? open.find((o) => o.id === options.orderId)
      : options.orderNumber !== undefined ? open.find((o) => o.number === options.orderNumber)
      : open.length === 1 ? open[0] : undefined
    if (!target) return { ok: false, reason: 'choose', orders: open.map((o) => ({ id: o.id, number: o.number, type: o.type })) }
    let added = false
    const updated = await patchOrder(target.id, (o) => {
      if (o.clientId !== clientId || o.status === 'cancelled' || isDone(cfg.statuses, o)) return o
      added = true
      const message = { from: 'client' as const, text: text.slice(0, 2000), at: Date.now(), ...(options.images?.length ? { images: options.images.slice(0, 4) } : {}), ...(options.discordId ? { discordId: options.discordId } : {}) }
      return withEvent({ ...o, thread: [...o.thread, message].slice(-500) }, 'new message from the client (via discord)')
    })
    if (!updated || !added) return { ok: false, reason: 'none' }
    await notifyOwner('message', updated, text)
    return { ok: true, orderId: target.id, number: target.number }
  }
  // Two retries or two different order buttons for the same Discord message must not both deliver it.
  return options.discordId ? withLock(`discord-message:${options.discordId}`, deliver, 30) : deliver()
}
