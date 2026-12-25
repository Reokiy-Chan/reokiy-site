import { NextRequest } from 'next/server'
import { getGlobalBlacklist, listRaffles } from '@/app/lib/raffles'
import { listOrders, latestOrder } from '@/app/lib/commissions/orders'
import { notifyClient } from '@/app/lib/commissions/notify'
import { store } from '@/app/lib/commissions/store'
import type { Ban } from '@/app/lib/commissions/queue'
import { buildPeople } from '@/app/lib/people'
import { gate, reply, fail, audited } from '@/app/lib/admin-guard'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** everyone who entered a raffle or ordered a commission, with the stats the card shows */
export async function GET(req: NextRequest) {
  const s = await gate(req)
  if (!('uid' in s)) return s
  const [raffles, orders, blacklist, banned, notes] = await Promise.all([listRaffles(), listOrders(), getGlobalBlacklist(), store.hgetall<Ban>('banned'), store.hgetall<string>('people-notes')])
  return reply({ people: buildPeople({ raffles, orders, blacklist, banned, notes }) })
}

/** { action: 'note', key, text } saves the private note; { action: 'notify', clientId, text } tells a client on their latest order (web event, push, DM queue) */
export async function POST(req: NextRequest) {
  const s = await gate(req)
  if (!('uid' in s)) return s
  const b = (await req.json().catch(() => null)) as { action?: string; key?: string; clientId?: string; text?: string } | null
  const text = (b?.text ?? '').trim().slice(0, 500)
  if (b?.action === 'note') {
    if (!b.key || b.key.length > 120) return fail('who?')
    if (text) await store.hset('people-notes', b.key, text); else await store.hdel('people-notes', b.key)
    return reply({ ok: true })
  }
  if (b?.action === 'notify') {
    if (!text) return fail('write the message first')
    const o = b.clientId ? await latestOrder(b.clientId) : null
    if (!o) return fail('this person has no commission to notify on yet')
    await notifyClient(o, { title: 'a note from reokiy', body: text })
    await audited(s, 'commission.message', o.client.name, text.slice(0, 80))
    return reply({ ok: true })
  }
  return fail('unknown action')
}
