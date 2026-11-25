import { NextRequest } from 'next/server'
import { getCode, consumeCode } from '@/app/lib/codes'
import { patchOrder } from '@/app/lib/commissions/orders'
import { own, json, fail, type Ctx } from '../../own'

/** the delivery code is bound to the order's client (own() checks it) and works once: asking again shows the same reward */
export async function POST(req: NextRequest, { params }: Ctx) {
  const r = await own(req, params)
  if (!('o' in r)) return r
  const d = r.o.delivery
  const code = d && (await getCode(d.codeId))
  if (!d || !code) return fail('nothing to redeem yet', 404)
  if (!d.redeemedAt) {
    if (!(await consumeCode(d.codeId))) return fail('that code was already used')
    await patchOrder(r.o.id, (o) => ({ ...o, delivery: { ...o.delivery!, redeemedAt: Date.now() } }))
  }
  return json({ ok: true, reward: { type: code.rewardType, content: code.rewardContent, title: code.rewardTitle ?? '' } })
}
