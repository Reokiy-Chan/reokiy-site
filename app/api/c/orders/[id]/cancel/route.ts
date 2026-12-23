import { NextRequest } from 'next/server'
import { Refused } from '@/app/lib/commissions/orders'
import { cancelAndNotify } from '@/app/lib/commissions/notify'
import { own, json, fail, type Ctx } from '../../own'

/** the client can cancel until the deposit is paid; the slot frees up because "cancelled" is not an active status */
export async function POST(req: NextRequest, { params }: Ctx) {
  const r = await own(req, params)
  if (!('o' in r)) return r
  try {
    const { order } = await cancelAndNotify(r.cfg, r.o.id, 'client')
    return order ? json({ ok: true }) : fail('not found', 404)
  } catch (error) {
    if (error instanceof Refused) return fail(error.message, 409)
    throw error
  }
}
