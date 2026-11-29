import { NextRequest, NextResponse, after } from 'next/server'
import { getSession } from '@/app/lib/auth'
import { buildStats } from '@/app/lib/console-stats'
import { maybeCapture } from '@/app/lib/socials'
import type { Range } from '@/app/(console)/admin/lib/types'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const s = await getSession(req)
  if (!s || s.setup) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const q = req.nextUrl.searchParams.get('range')
  const range: Range = q === '7d' || q === '90d' ? q : '30d'
  after(() => maybeCapture(6 * 3600_000).catch(() => {}))
  return NextResponse.json(await buildStats(range), { headers: { 'Cache-Control': 'no-store' } })
}
