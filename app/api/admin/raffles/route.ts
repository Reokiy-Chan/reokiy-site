import { NextRequest, NextResponse } from 'next/server'
import { gate } from '@/app/lib/admin-guard'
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
  const [session, all] = await Promise.all([gate(req), listRaffles()])
  if (session instanceof NextResponse) return session
  return NextResponse.json({ raffles: all.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()) })
}

export async function POST(req: NextRequest) {
  const session = await gate(req)
  if (session instanceof NextResponse) return session
  if (!canManage(session)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const body = await req.json().catch(() => null)
  if (!body?.title) return NextResponse.json({ error: 'Title required' }, { status: 400 })

  const raffle = await createRaffle({
    title: body.title,
    description: body.description ?? '',
    prizes: (Array.isArray(body.prizes) ? body.prizes.slice(0, 50) : []).flatMap((x: Record<string, unknown>): RafflePrize[] => {
      const label = typeof x?.label === 'string' ? x.label.trim().slice(0, 120) : ''
      if (!label) return []
      const codeId = typeof x.codeId === 'string' && x.codeId ? x.codeId.slice(0, 60) : undefined
      return [{ id: typeof x.id === 'string' && x.id ? x.id.slice(0, 60) : crypto.randomUUID(), label, ...(codeId ? { codeId } : {}) }]
    }),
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