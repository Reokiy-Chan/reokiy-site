import { NextRequest, NextResponse } from 'next/server'
import { allowsSameOriginWrite } from '@/app/lib/request-origin'
import { getClient, type ClientSession } from '@/app/lib/commissions/session'
import { getConfig } from '@/app/lib/commissions/config'
import { getOrder, type Order } from '@/app/lib/commissions/orders'
import type { ShopConfig } from '@/app/lib/commissions/types'

export const json = (body: unknown, status = 200) => NextResponse.json(body, { status })
export const fail = (error: string, status = 400) => json({ ok: false, error }, status)

/** the order, only for the client it belongs to: anyone else gets the same 404 as a missing order */
export async function own(req: NextRequest, params: Promise<{ id: string }>): Promise<{ c: ClientSession; o: Order; cfg: ShopConfig } | NextResponse> {
  if (!allowsSameOriginWrite(req.method, req.nextUrl, req.headers)) return fail('forbidden origin', 403)
  const c = await getClient(req)
  if (!c) return fail('sign in first', 401)
  const o = await getOrder((await params).id)
  if (!o || o.clientId !== c.id) return fail('not found', 404)
  return { c, o, cfg: await getConfig() }
}
export type Ctx = { params: Promise<{ id: string }> }
