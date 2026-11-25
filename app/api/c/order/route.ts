import { NextRequest, NextResponse } from 'next/server'
import { getClient } from '@/app/lib/commissions/session'
import { cleanDraft } from '@/app/lib/commissions/drafts'
import { submitOrder } from '@/app/lib/commissions/queue'

export async function POST(req: NextRequest) {
  const c = await getClient(req)
  if (!c) return NextResponse.json({ error: 'sign in first' }, { status: 401 })
  const d = cleanDraft(await req.json().catch(() => null))
  if (!d) return NextResponse.json({ ok: false, error: 'bad order' }, { status: 400 })
  try {
    const r = await submitOrder(c.id, d, { name: c.name, avatar: c.avatar })
    return NextResponse.json(r, { status: r.ok ? 200 : 400 })
  } catch {
    return NextResponse.json({ ok: false, error: 'busy, try again' }, { status: 503 })
  }
}
