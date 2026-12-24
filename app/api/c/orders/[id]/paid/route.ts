import { NextRequest } from 'next/server'
import { notifyOwner } from '@/app/lib/commissions/notify'
import { patchOrder } from '@/app/lib/commissions/orders'
import { own, json, fail, type Ctx } from '../../own'

/** the client says it paid: flags the payment so the owner checks it and marks it */
export async function POST(req: NextRequest, { params }: Ctx) {
  const r = await own(req, params)
  if (!('o' in r)) return r
  const which = ((await req.json().catch(() => null)) as { which?: string } | null)?.which
  if (which !== 'deposit' && which !== 'rest') return fail('which payment?')
  if (r.o.status === 'cancelled' || r.o.payments[which].paid) return fail('nothing to pay')
  if (which === 'rest' && !r.o.payments.deposit.paid) return fail('the deposit comes first')
  let changed = false
  const order = await patchOrder(r.o.id, (o) => {
    if (o.status === 'cancelled' || o.payments[which].paid || o.payments[which].claimed || (which === 'rest' && !o.payments.deposit.paid)) return o
    changed = true
    return { ...o, payments: { ...o.payments, [which]: { ...o.payments[which], claimed: true } } }
  })
  if (changed && order) await notifyOwner('payment', order, 'customer says they paid the ' + which + ' (€' + (order.payments[which].cents / 100).toFixed(2) + '). Check the payment before confirming.')
  return json({ ok: true })
}
