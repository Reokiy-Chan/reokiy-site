import { NextRequest, NextResponse } from 'next/server'
import { botAuth, dmFailed } from '@/app/lib/commissions/bot'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** { clientId, text, orderId?, reason }: Discord refused this DM */
export async function POST(req: NextRequest) {
  const a = await botAuth(req)
  if (a !== true) return NextResponse.json({ error: a === null ? 'bot not configured' : 'unauthorized' }, { status: a === null ? 503 : 401 })
  const b = await req.json().catch(() => null)
  if (typeof b?.clientId !== 'string' || typeof b?.text !== 'string') return NextResponse.json({ error: 'bad request' }, { status: 400 })
  await dmFailed({ clientId: b.clientId, text: b.text.slice(0, 500), ...(typeof b.orderId === 'string' ? { orderId: b.orderId } : {}) }, typeof b.reason === 'string' ? b.reason : 'unknown')
  return NextResponse.json({ ok: true })
}
