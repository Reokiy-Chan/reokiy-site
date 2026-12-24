import { NextRequest, NextResponse } from 'next/server'
import { addMessage, getOrder } from '@/app/lib/commissions/orders'
import { getClient } from '@/app/lib/commissions/session'
import { notifyOwner } from '@/app/lib/commissions/notify'
import { own, json, fail, type Ctx } from '../../own'

/** Chat refresh only reads the authenticated client's own order. */
export async function GET(req: NextRequest, { params }: Ctx) {
  const c = await getClient(req)
  if (!c) return fail('sign in first', 401)
  const o = await getOrder((await params).id)
  if (!o || o.clientId !== c.id) return fail('not found', 404)
  return NextResponse.json({ orderId: o.id, thread: o.thread }, { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function POST(req: NextRequest, { params }: Ctx) {
  const r = await own(req, params)
  if (!('o' in r)) return r
  const text = String(((await req.json().catch(() => null)) as { text?: unknown } | null)?.text ?? '').trim().slice(0, 2000)
  if (!text) return fail('write something first')
  await addMessage(r.o.id, { from: 'client', text, at: Date.now() })
  await notifyOwner('message', r.o, text)
  return json({ ok: true })
}
