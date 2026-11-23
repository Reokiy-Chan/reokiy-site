import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/app/lib/auth'
import { buildHome } from '@/app/lib/console-home'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const s = await getSession(req)
  if (!s || s.setup) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  return NextResponse.json(await buildHome(), { headers: { 'Cache-Control': 'no-store' } })
}
