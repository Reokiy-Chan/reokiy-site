import { store } from './store'
import { patchOrder, withEvent, type Order } from './orders'
import { pushConfigured, validSub, type PushSub } from '../fansly-push'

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
export async function notifyClient(order: Order, n: { title: string; body: string; act?: string; status?: string }): Promise<void> {
  await patchOrder(order.id, (o) => withEvent(o, n.body, n.act, n.status))
  const url = `/c?o=${order.id}`
  await Promise.all((await listPush(order.clientId)).map(async (s) => { if ((await sendPush(s, { title: n.title, body: n.body, url })) === 'gone') await removePush(order.clientId, s.endpoint) }))
  await store.rpush('dmq', { clientId: order.clientId, text: `${n.title}: ${n.body}`, orderId: order.id })
}
