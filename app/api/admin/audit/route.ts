import { NextRequest, NextResponse } from 'next/server'
import { gate } from '@/app/lib/admin-guard'
import { listAudit } from '@/app/lib/audit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const session = await gate(req) // root / admin / owner
  if (session instanceof NextResponse) return session

  const url = new URL(req.url)
  const limit = Math.min(parseInt(url.searchParams.get('limit') ?? '200'), 500)
  const entries = await listAudit(limit)
  return NextResponse.json({ entries })
}
