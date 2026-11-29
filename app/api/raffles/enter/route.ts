import { NextRequest, NextResponse } from 'next/server'
import { getClient } from '@/app/lib/commissions/session'
import { enterRaffle, listRaffles, sameAccount } from '@/app/lib/raffles'
import { pseudonymizeIp } from '@/app/lib/data'
import { readSettings, getTrueClientIp } from '@/app/lib/settings'
import { recordRaffleEntry } from '@/app/lib/daily'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status })

/** enter as the signed-in Discord account; one entry per account comes from enterRaffle */
export async function POST(req: NextRequest) {
  const [settings, c, body] = await Promise.all([readSettings(), getClient(req), req.json().catch(() => ({}))])
  if (!settings.rafflesEnabled) return fail('ended', 503)
  if (!c) return fail('unauthenticated', 401)
  const id = typeof body?.id === 'string' ? body.id : ''
  const r = await enterRaffle(id, c.name, pseudonymizeIp(getTrueClientIp(req.headers)) ?? '', c.id)
  if (!r.ok) {
    if (r.error === 'already_entered') return fail('already_entered', 409)
    if (r.error === 'forbidden' || r.error === 'ip_limit') return fail('forbidden', 403)
    return fail('ended', r.error === 'not_found' ? 404 : 410)
  }
  recordRaffleEntry().catch(() => {})
  const raffle = (await listRaffles()).find(x => x.id === id)
  const at = raffle ? raffle.entries.findIndex(e => sameAccount(e, c.name, c.id)) : -1
  return NextResponse.json({ ok: true, entryNumber: at + 1 || raffle?.entries.length || 1 })
}
