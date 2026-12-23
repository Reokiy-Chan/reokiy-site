import { NextRequest, NextResponse } from 'next/server'
import { botAuth, beat, takeDms } from '@/app/lib/commissions/bot'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const no = (a: boolean | null) => NextResponse.json({ error: a === null ? 'bot not configured' : 'unauthorized' }, { status: a === null ? 503 : 401 })

/** the bot asks for the DMs waiting (it takes them off the queue); asking also counts as a beat */
export async function POST(req: NextRequest) {
  const a = await botAuth(req)
  if (a !== true) return no(a)
  const b = await req.json().catch(() => null)
  await beat()
  return NextResponse.json({ dms: await takeDms(Number(b?.max) || 20) }, { headers: { 'Cache-Control': 'no-store' } })
}
