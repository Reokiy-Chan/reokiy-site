import { NextRequest, NextResponse, after } from 'next/server'
import { gate, fail, reply } from '@/app/lib/admin-guard'
import { hit } from '@/app/lib/ratelimit'
import { buildStats } from '@/app/lib/console-stats'
import { captureAuto, maybeCapture } from '@/app/lib/socials'
import type { Range } from '@/app/(console)/admin/lib/types'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const s = await gate(req)
  if (s instanceof NextResponse) return s
  const q = req.nextUrl.searchParams.get('range')
  const range: Range = q === '7d' || q === '90d' ? q : '30d'
  after(() => maybeCapture(6 * 3600_000).catch(() => {}))
  return NextResponse.json(await buildStats(range), { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(req: NextRequest) {
  const session = await gate(req)
  if (session instanceof NextResponse) return session
  if (await hit('stats-manual-sync', 60) > 1) return fail('Wait a minute before syncing again.', 429)
  return reply({ results: await captureAuto() })
}
