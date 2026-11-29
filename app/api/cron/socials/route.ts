import { NextRequest, NextResponse } from 'next/server'
import { captureAuto } from '@/app/lib/socials'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }
  // dev-only test hook: ?fail=bluesky,discord forces those platforms to throw
  const fail = process.env.NODE_ENV !== 'production'
    ? (req.nextUrl.searchParams.get('fail') ?? '').split(',').map(s => s.trim()).filter(Boolean)
    : []
  return NextResponse.json(await captureAuto(fail))
}
