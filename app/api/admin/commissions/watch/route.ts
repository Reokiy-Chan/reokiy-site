import { NextRequest } from 'next/server'
import { getOwner, saveOwner, getWatch, cleanWatch, saveWatch, watchStates, queueTest, PLATFORMS, type WatchPlatform } from '@/app/lib/commissions/watch'
import { store } from '@/app/lib/commissions/store'
import { botStatus } from '@/app/lib/commissions/bot'
import { scheduleBotWake } from '@/app/lib/commissions/bot-wake'
import { guard, audit, send, bad } from '../guard'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(req: NextRequest) {
  const s = await guard(req)
  if (!('uid' in s)) return s
  const [sources, states, bot, ownerId, failure] = await Promise.all([getWatch(), watchStates(), botStatus(), getOwner(), store.get<{ recipient: string; reason: string; at: number }>('owner-dm-failure')])
  return send({ sources, states, bot: bot.state, ownerId, ownerFailure: failure?.recipient === ownerId ? failure : null })
}

/** { sources } saves the accounts and channels */
export async function PUT(req: NextRequest) {
  const s = await guard(req)
  if (!('uid' in s)) return s
  const body = await req.json().catch(() => null)
  const c = cleanWatch(body?.sources)
  if (!c.ok) return bad(c.error)
  const ownerId = String(body?.ownerId ?? '').trim()
  if (ownerId && !/^\d{15,25}$/.test(ownerId)) return bad('your discord id is the long number (profile, copy user id)')
  if (!ownerId && c.sources.some((x) => x.dmX)) return bad('write your discord id so the bot knows who to remind')
  await Promise.all([saveWatch(c.sources), saveOwner(ownerId)])
  if (c.sources.some((source) => source.enabled)) scheduleBotWake()
  await audit(s, 'commission.config', 'watch', 'social alerts saved')
  return send({ ok: true })
}

/** { test: 'bluesky' } sends a test message to that account's channel (the bot picks it up within a minute) */
export async function POST(req: NextRequest) {
  const s = await guard(req)
  if (!('uid' in s)) return s
  const body = await req.json().catch(() => null)
  if (body?.test === 'owner') {
    const clientId = await getOwner()
    if (!clientId) return bad('save your Discord user ID first')
    await store.rpush('dmq', { clientId, text: 'Reokiy commissions: your owner notification test was delivered ♡' })
    scheduleBotWake()
    return send({ ok: true })
  }
  const p = body?.test as WatchPlatform
  if (!PLATFORMS.includes(p)) return bad('which one?')
  const err = await queueTest(p)
  return err ? bad(err) : send({ ok: true })
}
