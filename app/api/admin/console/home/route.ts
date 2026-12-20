import { NextRequest, NextResponse } from 'next/server'
import { gate } from '@/app/lib/admin-guard'
import { getSession } from '@/app/lib/auth'
import { buildHome } from '@/app/lib/console-home'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const [s, home] = await Promise.all([gate(req), buildHome()])
  if (s instanceof NextResponse) return s
  return NextResponse.json(home, { headers: { 'Cache-Control': 'no-store' } })
}
