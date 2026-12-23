import { NextRequest } from 'next/server'
import { getConfig } from '@/app/lib/commissions/config'
import { getOrder, listOrders, patchOrder, withEvent, retotal, Refused, type Order } from '@/app/lib/commissions/orders'
import { getBan } from '@/app/lib/commissions/queue'
import { notifyClient } from '@/app/lib/commissions/notify'
import { putPreview, putPrivate, removePrivate, fileMeta } from '@/app/lib/commissions/files'
import { store } from '@/app/lib/commissions/store'
import { getCode, getCodeByString, createCode } from '@/app/lib/codes'
import { appendEvent } from '@/app/lib/events'
import type { ShopConfig } from '@/app/lib/commissions/types'
import { guard, audit, send, bad } from '../../guard'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

type Ctx = { params: Promise<{ id: string }> }
type Body = Record<string, unknown>
const eur = (c: number) => `€${(c / 100).toFixed(2)}`
const MB = 1024 * 1024
const IMAGES = ['image/jpeg', 'image/png', 'image/webp']
const FINALS = ['application/zip', 'application/pdf', 'video/mp4', ...IMAGES]
const WORDS = ['MANGO', 'PEACH', 'MOCHI', 'LATTE', 'BERRY', 'MINT', 'COCOA', 'HONEY', 'PLUM', 'MILO']

const int = (v: unknown, min: number, max: number) => (typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : null)
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const statusAt = (cfg: ShopConfig, id: string) => cfg.statuses.findIndex((s) => s.id === id)
const isDone = (cfg: ShopConfig, o: Order) => !!cfg.statuses.find((s) => s.id === o.status)?.finished
const waitingQuote = (cfg: ShopConfig, o: Order) => cfg.types.find((t) => t.key === o.type)?.pricing === 'quote' && o.quote?.state !== 'accepted'
const signed = (c: number) => `${c > 0 ? '+' : '-'}${eur(Math.abs(c))}`

/** an order, its private note, and what is known about the client */
export async function GET(req: NextRequest, { params }: Ctx) {
  const s = await guard(req)
  if (!('uid' in s)) return s
  const o = await getOrder((await params).id)
  if (!o) return bad('not found', 404)
  if (req.nextUrl.searchParams.has('thread')) return send({ orderId: o.id, thread: o.thread })
  const mine = await listOrders((x) => x.clientId === o.clientId)
  const code = o.delivery ? await getCode(o.delivery.codeId) : null
  return send({ order: o, delivery: code ? { code: code.code, redeemed: !!o.delivery?.redeemedAt } : null, note: (await store.hget<string>('notes', o.id)) ?? '', client: { id: o.clientId, orders: mine.length, last: Math.max(...mine.map((x) => x.createdAt)), ban: await getBan(o.clientId) } })
}

/** json, or multipart for the ops that carry files (preview, deliver): the fields plus `files` */
async function read(req: NextRequest): Promise<{ b: Body; files: File[] } | null> {
  if ((req.headers.get('content-type') ?? '').startsWith('multipart/form-data')) {
    const f = await req.formData().catch(() => null)
    if (!f) return null
    const b: Body = {}
    for (const [k, v] of f.entries()) if (typeof v === 'string') b[k] = v
    return { b, files: f.getAll('files').filter((x): x is File => typeof x !== 'string') }
  }
  const b = await req.json().catch(() => null)
  return b && typeof b === 'object' ? { b: b as Body, files: [] } : null
}

/** the one door for the owner's changes to an order. Every change goes through patchOrder; the money is only ever recomputed here, in cents */
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const s = await guard(req)
  if (!('uid' in s)) return s
  const id = (await params).id
  const body = await read(req)
  if (!body) return bad('bad request')
  const { b, files } = body
  // multipart carries numbers as text
  const num = (v: unknown) => (typeof v === 'string' && v.trim() !== '' ? Number(v) : v)
  const cfg = await getConfig()
  const cur = await getOrder(id)
  if (!cur) return bad('not found', 404)
  const tag = `#${cur.number}`
  const gone = cur.status === 'cancelled'
  const stored: string[] = [] // files this call stored, removed again if the change does not happen
  const cleanup = async () => { for (const f of stored) { const m = await fileMeta(f); if (m) await removePrivate(m) } }

  try {
    switch (b.op) {
      case 'move': {
        const to = cfg.statuses.find((x) => x.id === b.status)
        if (!to) return bad('that status does not exist')
        if (to.id === 'cancelled') return bad('use cancel for that')
        if (to.finished) return bad('use deliver for that')
        let moved = false
        const o = await patchOrder(id, (x) => {
          if (x.status === 'cancelled' || isDone(cfg, x)) throw new Refused('this order is closed')
          if (waitingQuote(cfg, x) && statusAt(cfg, to.id) > 0) throw new Refused('send the quote first, and wait for it to be accepted')
          moved = x.status !== to.id
          return { ...x, status: to.id }
        })
        if (!o) return bad('not found', 404)
        if (moved) await notifyClient(o, { title: 'order update', body: to.client, status: to.id, act: to.act ?? undefined })
        await audit(s, 'commission.move', tag, to.label)
        appendEvent({ kind: 'commission', text: `order ${tag} moved to {obj}`, obj: to.label }).catch(() => {})
        return send({ ok: true, order: o })
      }

      case 'pay': {
        const which = b.which
        if (which !== 'deposit' && which !== 'rest') return bad('deposit or rest?')
        const method = text(b.method, 40)
        const stamp = cfg.statuses.findIndex((x) => x.act === 'stamp')
        let status: string | undefined
        const o = await patchOrder(id, (x) => {
          if (x.status === 'cancelled') throw new Refused('this order is cancelled')
          if (waitingQuote(cfg, x)) throw new Refused('there is no price yet: the quote comes first')
          if (x.payments[which].paid) throw new Refused('that payment is already marked')
          if (which === 'rest' && !x.payments.deposit.paid) throw new Refused('the deposit comes first')
          const p = { ...x.payments[which], paid: true, claimed: false, paidAt: Date.now(), ...(method ? { method } : {}) }
          const n: Order = { ...x, payments: { ...x.payments, [which]: p } }
          if (which === 'deposit' && stamp >= 0 && statusAt(cfg, x.status) < stamp) { n.status = cfg.statuses[stamp].id; status = n.status }
          return n
        })
        if (!o) return bad('not found', 404)
        await notifyClient(o, { title: 'payment received', body: which === 'deposit' ? 'deposit received, thank you' : 'all paid, thank you', act: 'stamp', status, payment: which })
        await audit(s, 'commission.pay', tag, `${which} ${eur(o.payments[which].cents)}${method ? ` via ${method}` : ''}`)
        appendEvent({ kind: 'commission', text: `${which} for order ${tag} marked {obj}`, obj: 'paid' }).catch(() => {})
        return send({ ok: true, order: o })
      }

      case 'price': {
        const c = int(num(b.cents), -10_000_000, 10_000_000)
        const reason = text(b.reason, 80)
        if (c === null || c === 0) return bad('give the change in cents, not zero')
        if (!reason) return bad('say why the price changes')
        if (/^(code |quote$|extra round$)/i.test(reason)) return bad('pick another label for that line') // those labels are read as other lines
        const o = await patchOrder(id, (x) => {
          if (x.status === 'cancelled' || isDone(cfg, x)) throw new Refused('this order is closed')
          if (x.payments.rest.paid) throw new Refused('it is paid in full already')
          const n = retotal({ ...x, lines: [...x.lines, { label: reason, cents: c }] })
          if (n.totalCents < 0 || n.payments.rest.cents < 0) throw new Refused('that goes below what is already paid')
          return withEvent(n, `the price changed (${signed(c)}): ${reason}`)
        })
        if (!o) return bad('not found', 404)
        await audit(s, 'commission.price', tag, `${signed(c)} ${reason}, total ${eur(o.totalCents)}`)
        return send({ ok: true, order: o })
      }

      case 'quote': {
        const c = int(num(b.cents), 100, 10_000_000)
        if (c === null) return bad('give the quote in cents')
        const o = await patchOrder(id, (x) => {
          if (cfg.types.find((t) => t.key === x.type)?.pricing !== 'quote') throw new Refused('this type has a fixed price')
          if (x.status === 'cancelled') throw new Refused('this order is cancelled')
          if (x.quote?.state === 'accepted') throw new Refused('the quote was accepted already')
          return { ...x, quote: { cents: c, state: 'sent' as const } }
        })
        if (!o) return bad('not found', 404)
        await notifyClient(o, { title: 'your quote is ready', body: `her quote is ${eur(c)}`, act: 'mail' })
        await audit(s, 'commission.quote', tag, eur(c))
        return send({ ok: true, order: o })
      }

      case 'message': {
        const t = text(b.text, 2000)
        if (!t) return bad('write something')
        if (gone) return bad('this order is cancelled')
        const o = await patchOrder(id, (x) => ({ ...x, thread: [...x.thread, { from: 'owner' as const, text: t, at: Date.now() }].slice(-500) }))
        if (!o) return bad('not found', 404)
        await notifyClient(o, { title: 'new message', body: 'she wrote to you', act: 'mail', dm: t })
        await audit(s, 'commission.message', tag, t.slice(0, 120))
        return send({ ok: true, order: o })
      }

      case 'preview': {
        if (!files.length || files.length > 6) return bad('send 1 to 6 images')
        if (gone || isDone(cfg, cur)) return bad('this order is closed')
        for (const f of files) if (!IMAGES.includes(f.type) || f.size > 4 * MB) return bad('previews are jpg, png or webp, up to 4 MB each')
        const round = cur.rounds + 1 // rounds counts the changes she was asked for: the first preview is round 1
        try {
          for (const f of files) stored.push(await putPreview(Buffer.from(await f.arrayBuffer()), round, { clientId: cur.clientId, orderId: id }))
        } catch {
          await cleanup()
          return bad('one of the images could not be read')
        }
        const curtain = cfg.statuses.findIndex((x) => x.act === 'curtain')
        let status: string | undefined
        const o = await patchOrder(id, (x) => {
          if (x.status === 'cancelled' || isDone(cfg, x)) throw new Refused('this order is closed')
          const now = Date.now()
          const n: Order = { ...x, loved: undefined, previews: [...x.previews, ...stored.map((p) => ({ id: p, kind: 'image' as const, at: now }))] }
          if (curtain >= 0 && statusAt(cfg, x.status) < curtain) { n.status = cfg.statuses[curtain].id; status = n.status }
          return n
        })
        if (!o) throw new Refused('not found')
        const count = stored.length
        stored.length = 0 // saved on the order: from here nothing is cleaned up
        await notifyClient(o, { title: 'your preview is ready', body: round > 1 ? `preview round ${round} is ready` : 'your preview is ready', act: 'curtain', status })
        await audit(s, 'commission.preview', tag, `round ${round}, ${count} image${count > 1 ? 's' : ''}`)
        return send({ ok: true, order: o, round })
      }

      case 'deliver': {
        const fin = cfg.statuses.find((x) => x.finished)
        if (!fin) return bad('the shop has no delivered status')
        if (gone || isDone(cfg, cur) || cur.delivery) return bad('this order is closed')
        if (!cur.payments.rest.paid && cur.payments.rest.cents > 0) return bad('mark the rest as paid first') // the final files only reach the client once this is paid
        const link = text(b.link, 500)
        if (files.length > 1) return bad('one file, or one link')
        if (!link && !files.length) return bad('add the final file or a link')
        if (link && !/^https?:\/\//i.test(link)) return bad('the link has to be http or https')
        let content = link
        if (files.length) {
          const f = files[0]
          if (f.size > 4 * MB) return bad('up to 4 MB here, use a link for bigger files')
          const fid = await putPrivate(Buffer.from(await f.arrayBuffer()), FINALS.includes(f.type) ? f.type : 'application/octet-stream', { clientId: cur.clientId, orderId: id, kind: 'file' })
          stored.push(fid)
          content = `/api/c/files/${fid}`
        }
        let code = ''
        for (let i = 0; i < 20 && !code; i++) {
          const c = `RK-${String(cur.number).padStart(4, '0')}-${WORDS[Math.floor(Math.random() * WORDS.length)]}${i ? i : ''}`
          if (!(await getCodeByString(c))) code = c
        }
        if (!code) throw new Refused('try again')
        const type = cfg.types.find((t) => t.key === cur.type)?.name ?? cur.type
        const entry = await createCode({ code, label: `order ${tag} for ${cur.client.name}`, rewardType: 'link', rewardContent: content, rewardTitle: `your ${type}`, maxUses: 1 })
        const o = await patchOrder(id, (x) => {
          if (x.status === 'cancelled' || isDone(cfg, x) || x.delivery) throw new Refused('this order is closed')
          return { ...x, status: fin.id, delivery: { codeId: entry.id } } // the code is bound to the client through the order: only its client can open it
        })
        if (!o) throw new Refused('not found')
        stored.length = 0
        await notifyClient(o, { title: 'it is yours', body: fin.client, act: fin.act ?? 'throw', status: fin.id })
        await audit(s, 'commission.deliver', tag, `code ${code}`)
        appendEvent({ kind: 'commission', text: `order ${tag} {obj}`, obj: 'delivered' }).catch(() => {})
        return send({ ok: true, order: o, code })
      }

      case 'ban': {
        if (b.unban === true) {
          await store.hdel('banned', cur.clientId)
          await audit(s, 'commission.ban', `${cur.client.name} (${tag})`, 'lifted')
          return send({ ok: true })
        }
        const raw = b.days === null || b.days === undefined || b.days === '' ? null : num(b.days)
        const days = raw === null ? null : int(raw, 1, 3650)
        if (raw !== null && days === null) return bad('days is 1 to 3650, or empty for good')
        await store.hset('banned', cur.clientId, { until: days === null ? null : Date.now() + days * 86_400_000 })
        await audit(s, 'commission.ban', `${cur.client.name} (${tag})`, days === null ? 'for good' : `${days} days`)
        return send({ ok: true })
      }

      case 'note': {
        const t = text(b.text, 2000)
        if (t) await store.hset('notes', id, t)
        else await store.hdel('notes', id) // kept apart from the order: the client's view of an order never carries it
        await audit(s, 'commission.note', tag, t ? 'edited' : 'cleared')
        return send({ ok: true })
      }

      case 'cancel': {
        if (gone) return send({ ok: true, order: cur })
        const o = await patchOrder(id, (x) => {
          if (isDone(cfg, x)) throw new Refused('it is delivered already')
          return withEvent({ ...x, status: 'cancelled' }, 'the order was cancelled')
        })
        if (!o) return bad('not found', 404)
        await audit(s, 'commission.cancel', tag, text(b.reason, 120) || undefined)
        appendEvent({ kind: 'commission', text: `order ${tag} {obj}`, obj: 'cancelled' }).catch(() => {})
        return send({ ok: true, order: o })
      }
    }
  } catch (e) {
    await cleanup().catch(() => {})
    if (e instanceof Refused) return bad(e.message, 409)
    if (e instanceof Error && e.message === 'busy, try again') return bad(e.message, 503)
    throw e
  }
  return bad('unknown op')
}
