import { NextRequest, NextResponse } from 'next/server'
import { getClient } from '@/app/lib/commissions/session'
import { listRaffles, sameAccount } from '@/app/lib/raffles'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** who is signed in with Discord and whether they are already in this raffle. The server is not checked (no guilds scope), so inServer is always true */
export async function GET(req: NextRequest) {
  const c = await getClient(req)
  if (!c) return NextResponse.json({ user: null, inServer: false, entered: false }, { headers: { 'Cache-Control': 'no-store' } })
  const id = req.nextUrl.searchParams.get('id')
  const raffle = id ? (await listRaffles()).find(r => r.id === id) : undefined
  const at = raffle ? raffle.entries.findIndex(e => sameAccount(e, c.name, c.id)) : -1
  return NextResponse.json(
    { user: { id: c.id, username: c.name, avatarUrl: c.avatar ?? '' }, inServer: true, entered: at >= 0, ...(at >= 0 ? { entryNumber: at + 1 } : {}) },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
