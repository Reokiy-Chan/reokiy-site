import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/app/lib/auth'
import { listRaffles, createRaffle } from '@/app/lib/raffles'
import type { RafflePrize } from '@/app/lib/raffles'
import { appendAudit } from '@/app/lib/audit'
import type { SessionPayload } from '@/app/lib/auth'

function canManage(s: SessionPayload): boolean {
  return s.r === 'root' || s.p === 'all' ||
    (Array.isArray(s.p) && (s.p.includes('admin') || s.p.includes('owner')))
}

export async function GET(req: NextRequest) {
  const session = await getSession(req)
  if (!session || session.setup) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const all = await listRaffles()
  return NextResponse.json({ raffles: all.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()) })
}

export async function POST(req: NextRequest) {
  const session = await getSession(req)
  if (!session || session.setup) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!canManage(session)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const body = await req.json().catch(() => null)
  if (!body?.title) return NextResponse.json({ error: 'Title required' }, { status: 400 })

  const raffle = await createRaffle({
    title: body.title,
    description: body.description ?? '',
    prizes: (body.prizes ?? []) as RafflePrize[],
    endsAt: body.endsAt,
    autoEnd: body.autoEnd ?? false,
    maxWinners: body.maxWinners ? Number(body.maxWinners) : 1,
    bannedUsernames: body.bannedUsernames ?? [],
    winners: [],
    winnerId: undefined,
    pickedAt: undefined,
  })
  await appendAudit({
    action: 'raffle.create',
    actorId: session.uid, actorName: session.u, actorUsername: session.u,
    target: raffle.title,
  }).catch(() => {})
  return NextResponse.json({ raffle })
}