import { NextRequest, NextResponse } from 'next/server'
import { botAuth, inbound } from '@/app/lib/commissions/bot'
import { store } from '@/app/lib/commissions/store'
import type { Ban } from '@/app/lib/commissions/queue'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** { clientId, text, orderId?, images? }: a client wrote to the bot. Banned people and people without an open order are told so and nothing is stored */
export async function POST(req: NextRequest) {
  const a = botAuth(req)
  if (a !== true) return NextResponse.json({ error: a === null ? 'bot not configured' : 'unauthorized' }, { status: a === null ? 503 : 401 })
  const b = await req.json().catch(() => null)
  if (typeof b?.clientId !== 'string' || typeof b?.text !== 'string' || !b.text.trim()) return NextResponse.json({ error: 'bad request' }, { status: 400 })
  const ban = await store.hget<Ban>('banned', b.clientId)
  if (ban && (ban.until === null || ban.until > Date.now())) return NextResponse.json({ ok: false, reason: 'banned' })
  const images = Array.isArray(b.images) ? b.images.filter((x: unknown): x is string => typeof x === 'string' && /^https:\/\//.test(x)).slice(0, 4) : undefined
  return NextResponse.json(await inbound(b.clientId, b.text, typeof b.orderId === 'string' ? b.orderId : undefined, images))
}
