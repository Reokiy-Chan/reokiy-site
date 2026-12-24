import { NextRequest } from 'next/server'
import { claimSlot, getOrder, Refused } from '@/app/lib/commissions/orders'
import { notifyOwner, cancelAndNotify } from '@/app/lib/commissions/notify'
import { own, json, fail, type Ctx } from '../../own'

/** accept or decline her quote. Accepting takes a slot, or joins the waitlist when the shop is full */
export async function POST(req: NextRequest, { params }: Ctx) {
  const r = await own(req, params)
  if (!('o' in r)) return r
  if (r.o.quote?.state !== 'sent') return fail('there is no quote to answer')
  const body = (await req.json().catch(() => null)) as { accept?: unknown; cents?: unknown } | null
  const accept = body?.accept === true
  const cents = r.o.quote.cents
  if (body?.cents !== undefined && body.cents !== cents) return fail('the quote changed, open it again', 409)
  if (!accept) {
    try {
      const { order, changed } = await cancelAndNotify(r.cfg, r.o.id, 'quote', cents)
      if (!order) return fail('not found', 404)
      if (changed) await notifyOwner('quote', order, 'declined')
    } catch (error) {
      if (error instanceof Refused) return fail(error.message, 409)
      throw error
    }
    return json({ ok: true })
  }
  const s = await claimSlot(r.cfg, r.o.id, cents)
  if (!s.ok) return fail(s.error, 409)
  if (!s.place) {
    const order = await getOrder(r.o.id)
    if (order) await notifyOwner('quote', order, 'accepted')
  }
  return json({ ok: true, ...(s.place ? { waitlisted: true, place: s.place } : {}) })
}
