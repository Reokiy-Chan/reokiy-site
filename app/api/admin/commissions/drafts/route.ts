import { NextRequest } from 'next/server'
import { store } from '@/app/lib/commissions/store'
import type { Draft } from '@/app/lib/commissions/types'
import { guard, send } from '../guard'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** configurators people have open and have not sent yet: who, what kind, how long ago */
export async function GET(req: NextRequest) {
  const s = await guard(req)
  if (!('uid' in s)) return s
  const all = await store.hgetall<{ draft: Draft; updatedAt: number }>('drafts')
  const drafts = Object.entries(all).map(([clientId, d]) => ({ clientId, type: d.draft.type, idea: d.draft.idea.slice(0, 140), refs: d.draft.refs.length, updatedAt: d.updatedAt })).sort((a, b) => b.updatedAt - a.updatedAt)
  return send({ drafts })
}
