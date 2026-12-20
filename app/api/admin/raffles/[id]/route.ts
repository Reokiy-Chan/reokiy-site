import { NextRequest, NextResponse } from 'next/server'
import { gate } from '@/app/lib/admin-guard'
import { updateRaffle, deleteRaffle, listRaffles, type Raffle } from '@/app/lib/raffles'
import { appendAudit } from '@/app/lib/audit'

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : undefined)

/** Allowlist: never entries, entryIps, winners, winnerId, pickedAt, id or createdAt (those change only through their own routes). */
function cleanPatch(b: unknown): Partial<Raffle> {
  const o = (b && typeof b === 'object' ? b : {}) as Record<string, unknown>
  const p: Partial<Raffle> = {}
  const title = str(o.title, 120)?.trim(); if (title) p.title = title
  const description = str(o.description, 2000); if (description !== undefined) p.description = description
  if (Array.isArray(o.prizes)) {
    p.prizes = o.prizes.slice(0, 50).flatMap((x) => {
      const r = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>
      const label = str(r.label, 120)?.trim()
      return label ? [{ id: str(r.id, 60) || crypto.randomUUID(), label, ...(str(r.description, 500) ? { description: str(r.description, 500) } : {}), ...(str(r.codeId, 60) ? { codeId: str(r.codeId, 60) } : {}) }] : []
    })
  }
  if (o.endsAt === null || o.endsAt === '') p.endsAt = undefined
  else if (typeof o.endsAt === 'string' && !isNaN(new Date(o.endsAt).getTime())) p.endsAt = o.endsAt
  if (typeof o.autoEnd === 'boolean') p.autoEnd = o.autoEnd
  if (typeof o.onePerIp === 'boolean') p.onePerIp = o.onePerIp
  const mw = Number(o.maxWinners); if (Number.isInteger(mw) && mw >= 1 && mw <= 100) p.maxWinners = mw
  if (o.status === 'active' || o.status === 'ended') p.status = o.status
  if (Array.isArray(o.bannedUsernames)) p.bannedUsernames = o.bannedUsernames.filter((x): x is string => typeof x === 'string').map((x) => x.slice(0, 80)).slice(0, 500)
  return p
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await gate(req)
  if (session instanceof NextResponse) return session
  const [{ id }, body] = await Promise.all([params, req.json().catch(() => ({}))])
  const patch = cleanPatch(body)
  const updated = await updateRaffle(id, patch)
  if (!updated) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  await appendAudit({
    action: 'raffle.update',
    actorId: session.uid, actorName: session.u, actorUsername: session.u,
    target: updated.title, detail: Object.keys(patch).join(', '),
  }).catch(() => {})
  return NextResponse.json({ raffle: updated })
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await gate(req)
  if (session instanceof NextResponse) return session
  const { id } = await params
  const raffles = await listRaffles()
  const raffle = raffles.find(r => r.id === id)
  await deleteRaffle(id)
  await appendAudit({
    action: 'raffle.delete',
    actorId: session.uid, actorName: session.u, actorUsername: session.u,
    target: raffle?.title ?? id,
  }).catch(() => {})
  return NextResponse.json({ ok: true })
}