import { NextRequest, NextResponse } from 'next/server'
import { botAuth, beat } from '@/app/lib/commissions/bot'
import { pollWatch, takeQueued } from '@/app/lib/commissions/watch'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** the bot asks (about once a minute) what to announce: new posts on her accounts, plus the tests the admin asked for */
export async function POST(req: NextRequest) {
  const a = await botAuth(req)
  if (a !== true) return NextResponse.json({ error: a === null ? 'bot not configured' : 'unauthorized' }, { status: a === null ? 503 : 401 })
  await beat()
  const [queued, fresh] = await Promise.all([takeQueued(), pollWatch().catch(() => [])])
  return NextResponse.json({ alerts: [...queued, ...fresh] })
}
