import { timingSafeEqual } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { scheduleBotWake } from '@/app/lib/commissions/bot-wake'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Optional external scheduler: run a social check and drain the queue on the Render bot. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  const got = Buffer.from(req.headers.get('authorization') ?? '')
  const expected = Buffer.from(`Bearer ${secret ?? ''}`)
  if (!secret || secret.length < 32 || got.length !== expected.length || !timingSafeEqual(got, expected)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }
  return scheduleBotWake()
    ? NextResponse.json({ ok: true }, { status: 202 })
    : NextResponse.json({ error: 'bot wake is not configured' }, { status: 503 })
}
