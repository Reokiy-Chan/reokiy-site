import { store } from './store'
import { getOrder, patchOrder, withEvent, Refused, type Order } from './orders'
import { pushConfigured, validSub, type PushSub } from '../fansly-push'
import { dmEmbed, welcomeEmbed, ownerEmbed, type DmEmbed } from './embeds'
import { scheduleBotWake } from './bot-wake'
import { getOwner } from './watch'
import { withLock } from './lock'
import type { ShopConfig } from './types'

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
  await store.rpush('dmq', { clientId: order.clientId, text: n.dm ?? `${n.title}: ${n.body}`, orderId: order.id, embed: dmEmbed(order, n) })
  scheduleBotWake()
  await pushClient(order, n)
}

async function pushClient(order: Order, n: { title: string; body: string }) {
  const url = `/c?o=${encodeURIComponent(order.id)}`
  await Promise.all((await listPush(order.clientId)).map(async (s) => { if ((await sendPush(s, { title: n.title, body: n.body, url })) === 'gone') await removePush(order.clientId, s.endpoint) }))
}

/** Record a cancellation once, with its event and durable Discord notification in the same Redis operation. */
export async function cancelAndNotify(cfg: ShopConfig, id: string, source: 'owner' | 'client' | 'quote', expectedCents?: number) {
  const title = 'order cancelled'
  const body = source === 'owner' ? 'reokiy cancelled your order.' : source === 'quote' ? 'you declined the quote and your order was cancelled.' : 'your cancellation has been confirmed.'
  const result = await withLock(`order:${id}`, async () => {
    const o = await getOrder(id)
    if (!o || o.status === 'cancelled') return { order: o, changed: false }
    if (cfg.statuses.find((s) => s.id === o.status)?.finished) throw new Refused('it is delivered already')
    if (source !== 'owner' && (o.payments.deposit.paid || o.payments.deposit.claimed)) throw new Refused('after the deposit, ask her in the chat')
    if (source === 'quote' && (o.quote?.state !== 'sent' || o.quote.cents !== expectedCents)) throw new Refused('the quote changed, open it again')
    const order = withEvent({ ...o, status: 'cancelled', ...(source === 'quote' && o.quote ? { quote: { ...o.quote, state: 'declined' as const } } : {}) }, body, undefined, 'cancelled')
    const changed = await store.recordCancellation(id, order, { clientId: o.clientId, orderId: o.id, text: `${title}: ${body}`, embed: dmEmbed(order, { title, body }) })
    return { order, changed }
  })
  if (result.order) scheduleBotWake()
  if (result.changed && result.order) await pushClient(result.order, { title, body }).catch(() => {})
  return result
}

/** the first DM, when the order is placed */
export async function welcomeDm(order: Order, p: { ahead: number; estimate: number }): Promise<void> {
  await store.rpush('dmq', { clientId: order.clientId, text: `order #${order.number} received`, orderId: order.id, embed: welcomeEmbed(order, p) })
  scheduleBotWake()
}

/** Send every customer update through the durable Discord DM queue, and the optional webhook. */
export async function notifyOwner(kind: Parameters<typeof ownerEmbed>[0], order: Order, text = ''): Promise<void> {
  const ownerId = await getOwner()
  if (ownerId) {
    const { url: _url, ...embed } = ownerEmbed(kind, order, text)
    await store.rpush('dmq', {
      clientId: ownerId,
      text: embed.title,
      embed,
    })
    scheduleBotWake()
  } else console.warn('[commission owner notification] no owner Discord ID configured')
  await ownerHook(kind, order, text)
}

/** a line in the owner's channel (webhook), when COMMISSIONS_WEBHOOK_URL is set. Never throws: it is a courtesy */
async function ownerHook(kind: Parameters<typeof ownerEmbed>[0], order: Order, text = ''): Promise<void> {
  const url = process.env.COMMISSIONS_WEBHOOK_URL
  if (!url || !/^https:\/\/(discord|discordapp)\.com\/api\/webhooks\//.test(url)) return
  try {
    const { author, footer, banner: _banner, button: _button, ...embed } = ownerEmbed(kind, order, text)
    await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'reokiy commissions', embeds: [{ ...embed, author: { name: author }, footer: { text: footer } }] }), signal: AbortSignal.timeout(4000) })
  } catch {}
}
export type { DmEmbed }
