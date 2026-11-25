import { NextRequest } from 'next/server'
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
  await patchOrder(r.o.id, (o) => ({ ...o, payments: { ...o.payments, [which]: { ...o.payments[which], claimed: true } } }))
  return json({ ok: true })
}
