import { NextRequest } from 'next/server'
import { getConfig } from '@/app/lib/commissions/config'
import { listOrders } from '@/app/lib/commissions/orders'
import { takesSlot, type Ban } from '@/app/lib/commissions/queue'
import { store } from '@/app/lib/commissions/store'
import { botStatus } from '@/app/lib/commissions/bot'
import { guard, send } from '../guard'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** the shop sign and the orders by status */
export async function GET(req: NextRequest) {
  const s = await guard(req)
  if (!('uid' in s)) return s
  const [cfg, orders, wait, notes, banned, bot] = await Promise.all([getConfig(), listOrders(), store.hgetall('waitlist'), store.hgetall<string>('notes'), store.hgetall<Ban>('banned'), botStatus()])
  const now = Date.now()
  const live = Object.fromEntries(Object.entries(banned).filter(([, b]) => b.until === null || b.until > now))
  return send({
    shop: { open: cfg.capacity.open, used: orders.filter((o) => takesSlot(cfg, o)).length, max: cfg.capacity.max, waiting: Object.keys(wait).length, bot: bot.state, dmsWaiting: bot.waiting, dmsFailed: bot.failed },
    columns: cfg.statuses.map((st) => ({
      status: st,
      orders: orders.filter((o) => o.status === st.id).sort((a, b) => b.createdAt - a.createdAt).map((o) => ({ ...o, note: notes[o.id] ?? '', banned: !!live[o.clientId] })),
    })),
  })
}
