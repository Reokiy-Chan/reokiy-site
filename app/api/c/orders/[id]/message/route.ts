import { NextRequest } from 'next/server'
import { addMessage } from '@/app/lib/commissions/orders'
import { own, json, fail, type Ctx } from '../../own'

export async function POST(req: NextRequest, { params }: Ctx) {
  const r = await own(req, params)
  if (!('o' in r)) return r
  const text = String(((await req.json().catch(() => null)) as { text?: unknown } | null)?.text ?? '').trim().slice(0, 2000)
  if (!text) return fail('write something first')
  await addMessage(r.o.id, { from: 'client', text, at: Date.now() })
  return json({ ok: true })
}
