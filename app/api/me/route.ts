import { NextResponse } from 'next/server'
import { getClient } from '@/app/lib/commissions/session'
import { getConfig } from '@/app/lib/commissions/config'
import { listOrders, unseen } from '@/app/lib/commissions/orders'
import { getSession } from '@/app/lib/auth'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** the profile menu: who you are (discord) and your orders. Read only, nothing about anyone else. */
export async function GET() {
  const c = await getClient()
  if (!c) return NextResponse.json({ me: null }, { headers: { 'Cache-Control': 'private, no-store' } })
  const [cfg, mine, admin] = await Promise.all([getConfig(), listOrders((o) => o.clientId === c.id), getSession()])
  const adminAccess = !!admin && !admin.setup && (admin.r === 'root' || admin.p === 'all' || admin.p.includes('admin') || admin.p.includes('owner'))
  const steps = cfg.statuses.filter((s) => s.id !== 'cancelled')
  const orders = await Promise.all(
    mine.sort((a, b) => Number(a.status === 'cancelled') - Number(b.status === 'cancelled') || b.createdAt - a.createdAt).slice(0, 5).map(async (o) => {
      const at = steps.findIndex((s) => s.id === o.status)
      const st = steps[at]
      return {
        id: o.id,
        number: o.number,
        what: cfg.types.find((t) => t.key === o.type)?.name ?? o.type,
        status: st?.label ?? o.status,
        step: at + 1,
        of: steps.length,
        done: o.status === 'cancelled' || !!st?.finished,
        news: (await unseen(o, c.id)).length,
      }
    }),
  )
  const pfp = c.avatar ? `https://cdn.discordapp.com/avatars/${c.id}/${c.avatar}.png?size=128` : null
  return NextResponse.json({ me: { name: c.name, pfp, orders, adminAccess } }, { headers: { 'Cache-Control': 'private, no-store' } })
}
