import { NextResponse } from 'next/server'
import { getClient } from '@/app/lib/commissions/session'
import { getConfig } from '@/app/lib/commissions/config'
import { listOrders, activeOrderSummaries } from '@/app/lib/commissions/orders'
import { getSession } from '@/app/lib/auth'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** the profile menu: who you are (discord) and your orders. Read only, nothing about anyone else. */
export async function GET() {
  const c = await getClient()
  if (!c) return NextResponse.json({ me: null }, { headers: { 'Cache-Control': 'private, no-store' } })
  const [cfg, mine, admin] = await Promise.all([getConfig(), listOrders((o) => o.clientId === c.id), getSession()])
  const adminAccess = !!admin && !admin.setup && (admin.r === 'root' || admin.p === 'all' || admin.p.includes('admin') || admin.p.includes('owner'))
  const orders = await activeOrderSummaries(cfg, mine, c.id)
  const pfp = c.avatar ? `https://cdn.discordapp.com/avatars/${c.id}/${c.avatar}.png?size=128` : null
  return NextResponse.json({ me: { name: c.name, pfp, orders, adminAccess } }, { headers: { 'Cache-Control': 'private, no-store' } })
}
