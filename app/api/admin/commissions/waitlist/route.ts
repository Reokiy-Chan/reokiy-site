import { NextRequest } from 'next/server'
import { store } from '@/app/lib/commissions/store'
import { listOrders } from '@/app/lib/commissions/orders'
import { leaveWaitlist } from '@/app/lib/commissions/queue'
import { listPush, sendPush, removePush } from '@/app/lib/commissions/notify'
import { scheduleBotWake } from '@/app/lib/commissions/bot-wake'
import { guard, audit, send, bad } from '../guard'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

type Wait = { joinedAt: number; n: number }

export async function GET(req: NextRequest) {
  const s = await guard(req)
  if (!('uid' in s)) return s
  const [wl, orders] = await Promise.all([store.hgetall<Wait>('waitlist'), listOrders()])
  const names = new Map(orders.map((o) => [o.clientId, o.client]))
  const list = Object.entries(wl).sort((a, b) => a[1].n - b[1].n).map(([clientId, w], i) => ({ clientId, place: i + 1, joinedAt: w.joinedAt, client: names.get(clientId) ?? null }))
  return send({ waitlist: list })
}

/** { clientId } takes one off the list */
export async function DELETE(req: NextRequest) {
  const s = await guard(req)
  if (!('uid' in s)) return s
  const id = new URL(req.url).searchParams.get('clientId')
  if (!id) return bad('which client?')
  await leaveWaitlist(id)
  await audit(s, 'commission.waitlist', id, 'removed from the waitlist')
  return send({ ok: true })
}

/** tells everyone on the waitlist that the shop has room (push and the bot's dm line) */
export async function POST(req: NextRequest) {
  const s = await guard(req)
  if (!('uid' in s)) return s
  const ids = Object.entries(await store.hgetall<Wait>('waitlist')).sort((a, b) => a[1].n - b[1].n).map(([id]) => id)
  const text = 'a slot is open, you can order now'
  for (const id of ids) {
    for (const sub of await listPush(id)) if ((await sendPush(sub, { title: 'reokiy commissions', body: text, url: '/c' })) === 'gone') await removePush(id, sub.endpoint)
    await store.rpush('dmq', { clientId: id, text: `reokiy commissions: ${text}` })
  }
  if (ids.length) scheduleBotWake()
  await audit(s, 'commission.waitlist', `${ids.length} clients`, 'notified: open')
  return send({ ok: true, notified: ids.length })
}
