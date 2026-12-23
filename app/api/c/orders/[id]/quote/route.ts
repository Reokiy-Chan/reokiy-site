import { NextRequest } from 'next/server'
import { patchOrder, claimSlot, withEvent, Refused } from '@/app/lib/commissions/orders'
import { ownerHook } from '@/app/lib/commissions/notify'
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
      await patchOrder(r.o.id, (o) => {
        if (o.quote?.state !== 'sent' || o.quote.cents !== cents) throw new Refused('the quote changed, open it again')
        return withEvent({ ...o, status: 'cancelled', quote: { ...o.quote, state: 'declined' } }, 'you declined the quote')
      })
    } catch (error) {
      if (error instanceof Refused) return fail(error.message, 409)
      throw error
    }
    void ownerHook('quote', r.o, 'declined')
    return json({ ok: true })
  }
  const s = await claimSlot(r.cfg, r.o.id, cents)
  if (!s.ok) return fail(s.error, 409)
  void ownerHook('quote', r.o, 'accepted')
  return json({ ok: true, ...(s.place ? { waitlisted: true, place: s.place } : {}) })
}
