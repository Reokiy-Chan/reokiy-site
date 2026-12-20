import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { captureAuto } from '@/app/lib/socials'

const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y) }

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret || !same(req.headers.get('authorization') ?? '', `Bearer ${secret}`)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }
  // dev-only test hook: ?fail=bluesky,discord forces those platforms to throw
  const fail = process.env.NODE_ENV !== 'production'
    ? (req.nextUrl.searchParams.get('fail') ?? '').split(',').map(s => s.trim()).filter(Boolean)
    : []
  return NextResponse.json(await captureAuto(fail))
}
