import { NextResponse } from 'next/server'
import { listRaffles } from '@/app/lib/raffles'

export const dynamic = 'force-dynamic'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** what the main site's Raffles section shows: the soonest-ending active raffle and the last winners. No raffle running: raffle is null */
export async function GET() {
  const all = await listRaffles()
  const now = Date.now()
  const live = all
    .filter(r => r.status === 'active' && (!r.endsAt || Date.parse(r.endsAt) > now))
    .sort((a, b) => (a.endsAt ? Date.parse(a.endsAt) : Infinity) - (b.endsAt ? Date.parse(b.endsAt) : Infinity))
  const winners = all
    .flatMap(r => (r.winners ?? []).map(w => ({ at: Date.parse(w.pickedAt), name: '@' + w.discordUsername, prize: w.prizeLabel ?? r.title })))
    .sort((a, b) => b.at - a.at)
    .slice(0, 4)
    .map(w => ({ name: w.name, prize: w.prize, month: MONTHS[new Date(w.at).getMonth()] ?? '' }))
  const r = live[0]
  const body = r
    ? { id: r.id, prize: r.prizes.map(p => p.label).join(' + ') || r.title, endsAt: r.endsAt ?? '', entries: r.entries.length, winners }
    : null
  return NextResponse.json({ raffle: body }, { headers: { 'Cache-Control': 'no-store' } })
}
