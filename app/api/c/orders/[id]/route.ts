import { NextRequest } from 'next/server'
import { seen, orderView } from '@/app/lib/commissions/orders'
import { own, json, type Ctx } from '../own'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest, { params }: Ctx) {
  const r = await own(req, params)
  if (!('o' in r)) return r
  // reading it is the visit: what happened since the last one is handed over once
  const view = await orderView(r.cfg, r.o)
  const news = await seen(r.o, r.c.id)
  const response = json({ ...view, news })
  response.headers.set('Cache-Control', 'private, no-store')
  return response
}
