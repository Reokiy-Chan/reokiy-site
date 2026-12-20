// The Discord bot's side of the site. The bot (services/bot) runs on its own machine and only ever calls /api/bot/*, with a shared secret:
//   it takes the DMs waiting in the queue, tells us the ones Discord refused, sends us what clients write back, and beats every 30 s.
import { timingSafeEqual } from 'crypto'
import type { NextRequest } from 'next/server'
import { store } from './store'
import { listOrders, patchOrder, withEvent, addMessage, type Order } from './orders'
import { getConfig } from './config'
import { ownerHook } from './notify'

const BEAT_KEY = 'bot-beat'
const ONLINE_MS = 90_000

export type BotDm = { clientId: string; text: string; orderId?: string; embed?: import('./embeds').DmEmbed }

/** true when the request carries the shared secret; false when it is wrong; null when the secret is not set up at all */
export function botAuth(req: NextRequest): boolean | null {
  const secret = process.env.BOT_SHARED_SECRET
  if (!secret || secret.length < 24) return null
  const got = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? ''
  const a = Buffer.from(got), b = Buffer.from(secret)
  return a.length === b.length && timingSafeEqual(a, b)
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
  if (d.orderId) await patchOrder(d.orderId, (o) => withEvent(o, 'DM not delivered: ' + reason.slice(0, 80)))
}

/** the orders a DM from this client could be about: theirs and still open */
export async function openOrdersOf(clientId: string): Promise<Order[]> {
  const cfg = await getConfig()
  return (await listOrders((o) => o.clientId === clientId && o.status !== 'cancelled' && !isDone(cfg.statuses, o))).sort((a, b) => b.createdAt - a.createdAt)
}

/** a client wrote to the bot: one open order takes it; several need `orderId` (the bot asks with buttons); none sends them away */
export async function inbound(clientId: string, text: string, orderId?: string, images?: string[]):
  Promise<{ ok: true; orderId: string; number: number } | { ok: false; reason: 'none' } | { ok: false; reason: 'choose'; orders: { id: string; number: number; type: string }[] }> {
  const open = await openOrdersOf(clientId)
  if (!open.length) return { ok: false, reason: 'none' }
  const target = orderId ? open.find((o) => o.id === orderId) : open.length === 1 ? open[0] : undefined
  if (!target) return { ok: false, reason: 'choose', orders: open.map((o) => ({ id: o.id, number: o.number, type: o.type })) }
  await addMessage(target.id, { from: 'client', text: text.slice(0, 2000), at: Date.now(), ...(images?.length ? { images: images.slice(0, 4) } : {}) })
  await patchOrder(target.id, (o) => withEvent(o, 'new message from the client (via discord)'))
  void ownerHook('message', target, text)
  return { ok: true, orderId: target.id, number: target.number }
}
