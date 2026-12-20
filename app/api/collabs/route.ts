import { NextResponse } from 'next/server'
import { readPublicCollabs } from '@/app/lib/collabs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Public, read-only: the collabs the board shows (never ids or admin data). Edge-cached for a minute. Falls back to the sample list. */
export async function GET() {
  const collabs = await readPublicCollabs()
  return NextResponse.json({ collabs }, { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } })
}
