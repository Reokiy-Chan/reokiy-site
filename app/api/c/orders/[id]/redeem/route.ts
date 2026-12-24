import { NextRequest } from 'next/server'
import { redeemDelivery } from '@/app/lib/commissions/delivery'
import { own, json, fail, type Ctx } from '../../own'

/** The gift is redeemed through the same reveal configuration as normal redeem codes. */
export async function POST(req: NextRequest, { params }: Ctx) {
  const r = await own(req, params)
  if (!('o' in r)) return r
  const body = await req.json().catch(() => null)
  const code = typeof body?.code === 'string' ? body.code : undefined
  const reward = await redeemDelivery(r.o.id, r.c.id, code)
  return reward ? json({ ok: true, ...reward }) : fail('nothing to redeem yet', 404)
}
