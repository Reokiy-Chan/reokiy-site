import { NextRequest } from 'next/server'
import { patchOrder, withEvent } from '@/app/lib/commissions/orders'
import { own, json, fail, type Ctx } from '../../own'

/** the client can cancel until the deposit is paid; the slot frees up because "cancelled" is not an active status */
export async function POST(req: NextRequest, { params }: Ctx) {
  const r = await own(req, params)
  if (!('o' in r)) return r
  if (r.o.status === 'cancelled') return json({ ok: true })
  if (r.o.payments.deposit.paid || r.o.payments.deposit.claimed || r.cfg.statuses.find((s) => s.id === r.o.status)?.finished) return fail('after the deposit, ask her in the chat')
  await patchOrder(r.o.id, (o) => withEvent({ ...o, status: 'cancelled' }, 'you cancelled the order'))
  return json({ ok: true })
}
