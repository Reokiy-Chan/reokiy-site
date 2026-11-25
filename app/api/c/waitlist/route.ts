import { NextRequest, NextResponse } from 'next/server'
import { getClient } from '@/app/lib/commissions/session'
import { getBan, joinWaitlist, leaveWaitlist } from '@/app/lib/commissions/queue'

export async function POST(req: NextRequest) {
  const c = await getClient(req)
  if (!c) return NextResponse.json({ error: 'sign in first' }, { status: 401 })
  if (await getBan(c.id)) return NextResponse.json({ error: 'not right now' }, { status: 403 })
  return NextResponse.json({ place: await joinWaitlist(c.id) })
}

export async function DELETE(req: NextRequest) {
  const c = await getClient(req)
  if (!c) return NextResponse.json({ error: 'sign in first' }, { status: 401 })
  await leaveWaitlist(c.id)
  return NextResponse.json({ ok: true })
}
