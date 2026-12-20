import { NextRequest } from 'next/server'
import { patchOrder, claimSlot, withEvent } from '@/app/lib/commissions/orders'
import { ownerHook } from '@/app/lib/commissions/notify'
import { own, json, fail, type Ctx } from '../../own'

/** accept or decline her quote. Accepting takes a slot, or joins the waitlist when the shop is full */
export async function POST(req: NextRequest, { params }: Ctx) {
  const r = await own(req, params)
  if (!('o' in r)) return r
  if (r.o.quote?.state !== 'sent') return fail('there is no quote to answer')
  const accept = ((await req.json().catch(() => null)) as { accept?: unknown } | null)?.accept === true
  if (!accept) {
    await patchOrder(r.o.id, (o) => withEvent({ ...o, status: 'cancelled', quote: { ...o.quote!, state: 'declined' } }, 'you declined the quote'))
    void ownerHook('quote', r.o, 'declined')
    return json({ ok: true })
  }
  const s = await claimSlot(r.cfg, r.o.id)
  void ownerHook('quote', r.o, 'accepted')
  return s.ok ? json({ ok: true, ...(s.place ? { waitlisted: true, place: s.place } : {}) }) : fail('not found', 404)
}
