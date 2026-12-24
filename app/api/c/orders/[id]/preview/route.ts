import { notifyOwner } from '@/app/lib/commissions/notify'
import { NextRequest } from 'next/server'
import { patchOrder, withEvent, retotal, Refused, ROUNDS_INCLUDED } from '@/app/lib/commissions/orders'
import type { Pin } from '@/app/lib/commissions/queue'
import { own, json, fail, type Ctx } from '../../own'

type Body = { action?: string; note?: unknown; pins?: unknown; accept?: unknown }
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const pct = (v: unknown) => Math.min(100, Math.max(0, num(v)))

/** love it, or ask for changes with pins. From the third round a change costs extra, and the client has to accept it */
export async function POST(req: NextRequest, { params }: Ctx) {
  const r = await own(req, params)
  if (!('o' in r)) return r
  const { o, cfg } = r
  const b = ((await req.json().catch(() => null)) ?? {}) as Body
  if (!o.previews.length || cfg.statuses.find((s) => s.id === o.status)?.finished || o.status === 'cancelled') return fail('there is no preview to answer')
  if (b.action === 'love') {
    let changed = false
    const updated = await patchOrder(o.id, (x) => {
      if (x.loved || x.status === 'cancelled') return x
      changed = true
      return { ...x, loved: Date.now(), thread: [...x.thread, { from: 'client', text: 'i love it ♡', at: Date.now() }] }
    })
    if (changed && updated) await notifyOwner('preview', updated, 'the customer approved the preview')
    return json({ ok: true })
  }
  if (b.action !== 'changes') return fail('love it, or ask for changes')
  const note = String(b.note ?? '').trim().slice(0, 2000)
  const pins: Pin[] = (Array.isArray(b.pins) ? b.pins : []).slice(0, 30).map((p) => ({ x: pct((p as Pin).x), y: pct((p as Pin).y), s: Math.max(0, Math.floor(num((p as Pin).s))) }))
  if (!note && !pins.length) return fail('say what should change')
  const cost = cfg.types.find((t) => t.key === o.type)?.roundCents ?? 0
  const wasExtra = o.rounds >= ROUNDS_INCLUDED
  if (wasExtra && cost > 0 && b.accept !== true) return fail('accept the extra round first')
  // rounds and the extra charge are read again under the order lock: a double click cannot charge twice or skip a paid round
  try {
    const updated = await patchOrder(o.id, (x) => {
      if (x.status === 'cancelled' || cfg.statuses.find((s) => s.id === x.status)?.finished) throw new Refused('the order is closed')
      const extra = x.rounds >= ROUNDS_INCLUDED
      if (extra !== wasExtra || x.rounds !== o.rounds) throw new Refused('the order changed, look again')
      const n = x.rounds + 1
      const lines = extra && cost > 0 ? [...x.lines, { label: 'extra round', cents: cost }] : x.lines
      const text = `changes for round ${n}${pins.length ? ` (${pins.length} pin${pins.length > 1 ? 's' : ''} on the photos)` : ''}: ${note || 'see my pins'}`
      return withEvent(retotal({ ...x, lines, rounds: n, loved: undefined, thread: [...x.thread, { from: 'client', text, at: Date.now(), pins }] }), `changes sent for round ${n}`)
    })
    if (updated) await notifyOwner('preview', updated, 'the customer requested changes: ' + (note || 'see the pins in the admin'))
  } catch (e) {
    if (e instanceof Refused) return fail(e.message, 409)
    throw e
  }
  return json({ ok: true })
}
