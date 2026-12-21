import { NextRequest } from 'next/server'
import { getWatch, cleanWatch, saveWatch, watchStates, queueTest, PLATFORMS, type WatchPlatform } from '@/app/lib/commissions/watch'
import { botStatus } from '@/app/lib/commissions/bot'
import { guard, audit, send, bad } from '../guard'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(req: NextRequest) {
  const s = await guard(req)
  if (!('uid' in s)) return s
  const [sources, states, bot] = await Promise.all([getWatch(), watchStates(), botStatus()])
  return send({ sources, states, bot: bot.state })
}

/** { sources } saves the accounts and channels */
export async function PUT(req: NextRequest) {
  const s = await guard(req)
  if (!('uid' in s)) return s
  const body = await req.json().catch(() => null)
  const c = cleanWatch(body?.sources)
  if (!c.ok) return bad(c.error)
  await saveWatch(c.sources)
  await audit(s, 'commission.config', 'watch', 'social alerts saved')
  return send({ ok: true })
}

/** { test: 'bluesky' } sends a test message to that account's channel (the bot picks it up within a minute) */
export async function POST(req: NextRequest) {
  const s = await guard(req)
  if (!('uid' in s)) return s
  const body = await req.json().catch(() => null)
  const p = body?.test as WatchPlatform
  if (!PLATFORMS.includes(p)) return bad('which one?')
  const err = await queueTest(p)
  return err ? bad(err) : send({ ok: true })
}
