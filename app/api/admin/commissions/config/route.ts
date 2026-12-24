import { NextRequest } from 'next/server'
import { getConfig, saveConfig } from '@/app/lib/commissions/config'
import { CANCELLED } from '@/app/lib/commissions/defaults'
import type { ShopConfig, Status, TypeConfig } from '@/app/lib/commissions/types'
import { applyFieldPrices, applyOptionPrices } from '@/app/lib/commissions/prices'
import { parseCollabs, parseReviews } from '@/app/lib/commissions/showcase'
import { guard, audit, send, bad } from '../guard'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(req: NextRequest) {
  const s = await guard(req)
  if (!('uid' in s)) return s
  return send({ config: await getConfig() })
}

const int = (v: unknown, min: number, max: number) => (typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : null)
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : null)
const web = (v: string) => v === '' || /^https?:\/\//i.test(v)

/** the shop settings: open or closed, capacity, estimate, types (prices and wording), payment methods, faq and the two texts. Only the known fields are read */
export async function PATCH(req: NextRequest) {
  const s = await guard(req)
  if (!('uid' in s)) return s
  const b = (await req.json().catch(() => null)) as Record<string, any> | null
  if (!b || typeof b !== 'object') return bad('bad settings')
  const cfg = await getConfig()
  const next: ShopConfig = { ...cfg, capacity: { ...cfg.capacity } }
  const changed: string[] = []

  const cap = b.capacity
  if (cap && typeof cap === 'object') {
    if (cap.open !== undefined) { if (typeof cap.open !== 'boolean') return bad('open is true or false'); next.capacity.open = cap.open; changed.push(cap.open ? 'open' : 'closed') }
    if (cap.autoClose !== undefined) { if (typeof cap.autoClose !== 'boolean') return bad('autoClose is true or false'); next.capacity.autoClose = cap.autoClose; changed.push('autoClose') }
    if (cap.max !== undefined) { const n = int(cap.max, 1, 50); if (n === null) return bad('capacity is 1 to 50'); next.capacity.max = n; changed.push(`capacity ${n}`) }
    if (cap.perClient !== undefined) { const n = int(cap.perClient, 1, 10); if (n === null) return bad('per client is 1 to 10'); next.capacity.perClient = n; changed.push('perClient') }
    if (cap.estimate !== undefined) {
      if (cap.estimate === 'auto') next.capacity.estimate = 'auto'
      else if (cap.estimate && typeof cap.estimate === 'object') {
        const e: Record<string, number> = {}
        for (const [k, v] of Object.entries(cap.estimate)) { const n = int(v, 1, 365); if (n === null) return bad('an estimate is 1 to 365 days'); e[k] = n }
        next.capacity.estimate = e
      } else return bad('estimate is auto or days per type')
      changed.push('estimate')
    }
  }

  if (b.types !== undefined) {
    if (!Array.isArray(b.types)) return bad('types is a list')
    try {
    next.types = cfg.types.map((t): TypeConfig => {
      const p = b.types.find((x: any) => x?.key === t.key)
      if (!p) return t
      const n: TypeConfig = { ...t }
      if (typeof p.name === 'string' && p.name.trim()) n.name = p.name.trim().slice(0, 60)
      if (typeof p.time === 'string') n.time = p.time.trim().slice(0, 60)
      if (p.pricing === 'fixed' || p.pricing === 'quote') n.pricing = p.pricing
      const base = int(p.baseCents, 0, 10_000_000); if (base !== null) n.baseCents = base
      const round = int(p.roundCents, 0, 10_000_000); if (round !== null) n.roundCents = round
      if (p.rights && typeof p.rights === 'object') n.rights = { usage: typeof p.rights.usage === 'boolean' ? p.rights.usage : t.rights.usage, license: typeof p.rights.license === 'boolean' ? p.rights.license : t.rights.license }
      if (Array.isArray(p.extras)) n.extras = t.extras.map((e) => { const q = p.extras.find((x: any) => x?.id === e.id); const c = q ? int(q.priceCents, 0, 10_000_000) : null; return c === null ? e : { ...e, priceCents: c } })
      if (p.fields !== undefined) { const r = applyFieldPrices(n, p.fields); if (!r.ok) throw new Error(r.error); n.steps = r.value }
      return n
    })
    } catch (e) { return bad(e instanceof Error ? e.message : 'bad types') }
    changed.push('types')
  }
  for (const k of ['usage', 'gallery'] as const) {
    if (b[k] === undefined) continue
    const r = applyOptionPrices(next[k], b[k])
    if (!r.ok) return bad(r.error)
    next[k] = r.value
    changed.push(k)
  }

  if (b.statuses !== undefined) {
    // the list order is the board order. Existing ids stay (orders point at them); new ones get an id from their name; 'cancelled' is always last and fixed
    const ACTS = ['kick', 'stamp', 'mail', 'push', 'curtain', 'throw']
    if (!Array.isArray(b.statuses) || b.statuses.length > 12) return bad('up to 12 statuses')
    const have = new Map(cfg.statuses.map((x) => [x.id, x]))
    const list: Status[] = []
    for (const x of b.statuses as any[]) {
      const label = str(x?.label, 30), client = str(x?.client, 120)
      if (!label || client === null) return bad('a status needs a name')
      if (x.act !== null && !ACTS.includes(x.act)) return bad('that act does not exist')
      if (typeof x.active !== 'boolean' || typeof x.finished !== 'boolean') return bad('active and finished are true or false')
      let id = typeof x.id === 'string' ? x.id : ''
      if (id) { if (!have.has(id) || id === CANCELLED.id) return bad('unknown status') }
      else { id = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'status'; if (have.has(id)) id += '-2' }
      if (list.some((y) => y.id === id)) return bad('a status is listed twice')
      list.push({ id, label, client, act: x.act, active: x.active, finished: x.finished })
    }
    const old = cfg.statuses.filter((x) => x.id !== CANCELLED.id)
    if (old.some((x) => !list.some((y) => y.id === x.id))) return bad('a status with orders cannot be removed')
    if (list[0]?.id !== old[0]?.id) return bad('the first status stays first')
    if (list.filter((x) => x.finished).length !== 1) return bad('exactly one status is the finished one')
    next.statuses = [...list, have.get(CANCELLED.id) ?? CANCELLED]
    changed.push('statuses')
  }

  if (b.payMethods !== undefined) {
    if (!Array.isArray(b.payMethods) || b.payMethods.length > 10) return bad('up to 10 payment methods')
    const list: ShopConfig['payMethods'] = []
    for (const m of b.payMethods) {
      const name = str(m?.name, 40), link = str(m?.link, 300), note = str(m?.note, 200)
      if (!name || link === null || note === null || !web(link)) return bad('a payment method needs a name. use an http(s) address if you add a link')
      list.push({ name, link, note })
    }
    next.payMethods = list
    changed.push('payMethods')
  }
  if (b.jpyToEur !== undefined) { if (typeof b.jpyToEur !== 'number' || !(b.jpyToEur > 0 && b.jpyToEur < 1)) return bad('jpy to eur is a small positive number'); next.jpyToEur = b.jpyToEur; changed.push('jpyToEur') }
  if (b.faq !== undefined) {
    if (!Array.isArray(b.faq) || b.faq.length > 40) return bad('up to 40 questions')
    next.faq = b.faq.map((f: any) => ({ q: str(f?.q, 200) ?? '', a: str(f?.a, 2000) ?? '', keys: Array.isArray(f?.keys) ? f.keys.filter((k: unknown): k is string => typeof k === 'string').slice(0, 10).map((k: string) => k.slice(0, 40)) : [] })).filter((f: { q: string }) => f.q)
    changed.push('faq')
  }
  if (b.collabs !== undefined) { const r = parseCollabs(b.collabs); if (!r.ok) return bad(r.error); next.collabs = r.value; changed.push('collabs') }
  if (b.reviews !== undefined) { const r = parseReviews(b.reviews); if (!r.ok) return bad(r.error); next.reviews = r.value; changed.push('reviews') }
  for (const k of ['tos', 'license'] as const) {
    if (b[k] === undefined) continue
    const v = str(b[k], 20_000)
    if (v === null) return bad(`${k} is text`)
    next[k] = v
    changed.push(k)
  }

  if (!changed.length) return bad('nothing to change')
  await saveConfig(next)
  await audit(s, 'commission.config', 'shop', changed.join(', '))
  return send({ ok: true, config: next })
}
