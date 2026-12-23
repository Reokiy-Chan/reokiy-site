import { store } from './store'
import { patchOrder, withEvent, type Order } from './orders'
import { pushConfigured, validSub, type PushSub } from '../fansly-push'
import { dmEmbed, welcomeEmbed, ownerEmbed, type DmEmbed } from './embeds'
import { scheduleBotWake } from './bot-wake'
import { getOwner } from './watch'

export { validSub, type PushSub }
const MAX_SUBS = 5 // devices per client

/** one Web Push message to one subscription; 'gone' when the browser dropped it (404 or 410) */
export async function sendPush(sub: PushSub, msg: { title: string; body: string; url: string }): Promise<'ok' | 'gone' | 'failed'> {
  if (!pushConfigured()) return 'failed'
  const webpush = (await import('web-push')).default
  webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? process.env.NEXT_PUBLIC_SITE_URL ?? 'mailto:admin@example.com', process.env.VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!)
  try {
    await webpush.sendNotification(sub, JSON.stringify(msg), { TTL: 3600 })
    return 'ok'
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode
    return code === 404 || code === 410 ? 'gone' : 'failed'
  }
}

export const listPush = async (clientId: string) => (await store.hget<PushSub[]>('push', clientId)) ?? []
export async function addPush(clientId: string, sub: PushSub): Promise<void> {
  await store.hset('push', clientId, [...(await listPush(clientId)).filter((s) => s.endpoint !== sub.endpoint), sub].slice(-MAX_SUBS))
}
export async function removePush(clientId: string, endpoint: string): Promise<void> {
  const left = (await listPush(clientId)).filter((s) => s.endpoint !== endpoint)
  if (left.length) await store.hset('push', clientId, left); else await store.hdel('push', clientId)
}

/** tells the client: an event on the order page (she acts it out on the next visit), Web Push to every device, and a line for the bot's DM (phase 2) */
export async function notifyClient(order: Order, n: { title: string; body: string; act?: string; status?: string; payment?: 'deposit' | 'rest'; /** what the DM says when it should carry more than the short body (her message text) */ dm?: string }): Promise<void> {
  await patchOrder(order.id, (o) => withEvent(o, n.body, n.act, n.status))
  const url = `/c?o=${order.id}`
  await Promise.all((await listPush(order.clientId)).map(async (s) => { if ((await sendPush(s, { title: n.title, body: n.body, url })) === 'gone') await removePush(order.clientId, s.endpoint) }))
  await store.rpush('dmq', { clientId: order.clientId, text: n.dm ?? `${n.title}: ${n.body}`, orderId: order.id, embed: dmEmbed(order, n) })
  scheduleBotWake()
}

/** the first DM, when the order is placed */
export async function welcomeDm(order: Order, p: { ahead: number; estimate: number }): Promise<void> {
  await store.rpush('dmq', { clientId: order.clientId, text: `order #${order.number} received`, orderId: order.id, embed: welcomeEmbed(order, p) })
  scheduleBotWake()
}

/** Notify the configured owner through the same persistent bot queue as customer DMs. */
export async function ownerOrderDm(order: Order): Promise<void> {
  const ownerId = await getOwner()
  if (!ownerId) return
  const { url, ...embed } = ownerEmbed('order', order)
  await store.rpush('dmq', {
    clientId: ownerId,
    text: `new commission #${order.number} from ${order.client.name}`,
    embed: { ...embed, button: { label: 'open commissions admin', url } },
  })
  scheduleBotWake()
}

/** a line in the owner's channel (webhook), when COMMISSIONS_WEBHOOK_URL is set. Never throws: it is a courtesy */
export async function ownerHook(kind: 'order' | 'message' | 'quote', order: Order, text = ''): Promise<void> {
  const url = process.env.COMMISSIONS_WEBHOOK_URL
  if (!url || !/^https:\/\/(discord|discordapp)\.com\/api\/webhooks\//.test(url)) return
  try {
    await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'reokiy commissions', embeds: [ownerEmbed(kind, order, text)] }), signal: AbortSignal.timeout(4000) })
  } catch {}
}
export type { DmEmbed }
