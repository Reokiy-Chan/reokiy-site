import { NextRequest, NextResponse } from 'next/server'
import { feedToken, listPlans, sameToken, toIcs } from '@/app/lib/calendar'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** the phone feed: no session (a calendar app has none), the secret in ?t= is the key. 404 for anything else, so it does not announce itself. */
export async function GET(req: NextRequest) {
  const t = new URL(req.url).searchParams.get('t') ?? ''
  if (!t || !sameToken(t, await feedToken())) return new NextResponse('not found', { status: 404 })
  return new NextResponse(toIcs(await listPlans()), { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'no-store' } })
}
