import { NextRequest, NextResponse } from 'next/server'
import { botAuth, beat } from '@/app/lib/commissions/bot'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** the bot says it is alive (it also beats whenever it asks for DMs) */
export async function POST(req: NextRequest) {
  const a = await botAuth(req)
  if (a !== true) return NextResponse.json({ error: a === null ? 'bot not configured' : 'unauthorized' }, { status: a === null ? 503 : 401 })
  await beat()
  return NextResponse.json({ ok: true })
}
