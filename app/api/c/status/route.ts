import { NextResponse } from 'next/server'
import { getConfig } from '@/app/lib/commissions/config'
import { listOrders, takesSlot } from '@/app/lib/commissions/queue'
import { store } from '@/app/lib/commissions/store'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** the shop sign for the main site: public, counts only, nothing about anyone */
export async function GET() {
  const [cfg, orders, wait] = await Promise.all([getConfig(), listOrders(), store.hgetall('waitlist')])
  const live = orders.filter((o) => takesSlot(cfg, o))
  const workAt = cfg.statuses.findIndex((s) => s.act === 'push')
  const working = workAt < 0 ? 0 : live.filter((o) => cfg.statuses.findIndex((s) => s.id === o.status) >= workAt).length
  const max = cfg.capacity.max
  return NextResponse.json(
    { open: cfg.capacity.open, slotsTotal: max, slotsLeft: Math.max(0, max - live.length), working, queued: live.length - working + Object.keys(wait).length },
    { headers: { 'Cache-Control': 'public, s-maxage=10, stale-while-revalidate=30' } },
  )
}
