import { NextRequest, NextResponse } from 'next/server'
import { gate } from '@/app/lib/admin-guard'
import { getSession } from '@/app/lib/auth'
import { setManual, type Platform } from '@/app/lib/socials'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const s = await gate(req)
  if (s instanceof NextResponse) return s
  let body: any
  try { body = await req.json() } catch { return NextResponse.json({ error: 'bad body' }, { status: 400 }) }
  if (!body || typeof body.platform !== 'string' || typeof body.count !== 'number') {
    return NextResponse.json({ error: 'bad body' }, { status: 400 })
  }
  const r = await setManual(body.platform as Platform, body.count)
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 400 })
  return NextResponse.json({ ok: true })
}
