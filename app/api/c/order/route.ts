import { NextRequest, NextResponse } from 'next/server'
import { getClient } from '@/app/lib/commissions/session'
import { cleanDraft } from '@/app/lib/commissions/drafts'
import { submitOrder } from '@/app/lib/commissions/queue'
import { getOrder } from '@/app/lib/commissions/orders'
import { welcomeDm, ownerHook, ownerOrderDm } from '@/app/lib/commissions/notify'

export async function POST(req: NextRequest) {
  const c = await getClient(req)
  if (!c) return NextResponse.json({ error: 'sign in first' }, { status: 401 })
  const d = cleanDraft(await req.json().catch(() => null))
  if (!d) return NextResponse.json({ ok: false, error: 'bad order' }, { status: 400 })
  try {
    const r = await submitOrder(c.id, d, { name: c.name, avatar: c.avatar })
    if (r.ok && !r.waitlisted) {
      const o = await getOrder(r.id)
      if (o) await Promise.allSettled([welcomeDm(o, { ahead: r.ahead, estimate: r.estimate }), ownerHook('order', o), ownerOrderDm(o)])
    }
    return NextResponse.json(r, { status: r.ok ? 200 : 400 })
  } catch {
    return NextResponse.json({ ok: false, error: 'busy, try again' }, { status: 503 })
  }
}
