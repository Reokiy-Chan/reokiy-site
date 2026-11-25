import { NextRequest } from 'next/server'
import { cleanDraft } from '@/app/lib/commissions/drafts'
import { editOrder } from '@/app/lib/commissions/orders'
import { own, json, fail, type Ctx } from '../../own'

export async function POST(req: NextRequest, { params }: Ctx) {
  const r = await own(req, params)
  if (!('o' in r)) return r
  const d = cleanDraft(await req.json().catch(() => null))
  if (!d) return fail('bad order')
  const e = await editOrder(r.cfg, r.o.id, d)
  return e.ok ? json({ ok: true }) : fail(e.error)
}
