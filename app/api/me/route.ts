import { NextResponse, type NextRequest } from 'next/server'
import { getClient } from '@/app/lib/commissions/session'
import { getConfig } from '@/app/lib/commissions/config'
import { listOrders, activeOrderSummaries } from '@/app/lib/commissions/orders'

const ADMIN_SHORTCUT_IDS = new Set(['1152931582567526431', '1023628644213587998'])

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** the profile menu: who you are (discord) and your orders. Read only, nothing about anyone else. */
export async function GET(request: NextRequest) {
  const c = await getClient(request)
  if (!c) return NextResponse.json({ me: null }, { headers: { 'Cache-Control': 'private, no-store' } })
  const [cfg, mine] = await Promise.all([getConfig(), listOrders((o) => o.clientId === c.id)])
  const adminAccess = ADMIN_SHORTCUT_IDS.has(c.id)
  const orders = await activeOrderSummaries(cfg, mine, c.id)
  const pfp = c.avatar ? `https://cdn.discordapp.com/avatars/${c.id}/${c.avatar}.png?size=128` : null
  return NextResponse.json({ me: { name: c.name, pfp, orders, adminAccess } }, { headers: { 'Cache-Control': 'private, no-store' } })
}
