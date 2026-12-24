for (const k of ['KV_REST_API_URL', 'KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN']) process.env[k] = ''
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
process.env.COMMISSIONS_DATA_DIR = mkdtempSync(path.join(tmpdir(), 'comm-queue-'))
process.env.CODES_DATA_DIR = process.env.COMMISSIONS_DATA_DIR
import test from 'node:test'
import assert from 'node:assert'
import type { Draft } from './types'

// dynamic imports so the env above is set first
const load = async () => ({ ...(await import('./queue')), ...(await import('./store')), ...(await import('./config')), ...(await import('./defaults')) })
const photo = (o: Partial<Draft> = {}): Draft => ({
  type: 'photo', idea: 'a rooftop', values: { qty: 5 }, refs: [], extras: [], date: '',
  rights: { usage: 'personal', gallery: 'yes', credit: '', gift: false, giftTo: '' }, adult: true, terms: true, ...o,
})

test('two orders racing for the last slot: one gets it, one waits', async () => {
  const { submitOrder, listOrders, store, saveConfig, DEFAULT_CONFIG } = await load()
  await saveConfig({ ...DEFAULT_CONFIG, capacity: { ...DEFAULT_CONFIG.capacity, max: 2, perClient: 2 } })
  await store.hset('orders', 'x', { id: 'x', number: 1, clientId: 'old', type: 'photo', status: 'new', createdAt: 1, events: [] })
  const r = await Promise.all([submitOrder('a', photo()), submitOrder('b', photo())])
  assert.strictEqual(r.filter((x) => x.ok && !x.waitlisted).length, 1)
  assert.strictEqual(r.filter((x) => x.ok && x.waitlisted).length, 1)
  assert.strictEqual((await listOrders()).length, 2)
})

test('a price sent by the client changes nothing', async () => {
  const { submitOrder, listOrders, store, saveConfig, DEFAULT_CONFIG } = await load()
  await saveConfig(DEFAULT_CONFIG)
  await store.hdel('orders', 'x')
  const r = await submitOrder('c', photo({ values: { qty: 5, price: 1, total: 1, totalCents: 1 } }))
  assert.ok(r.ok && !r.waitlisted)
  const o = (await listOrders()).find((x) => x.clientId === 'c')!
  assert.strictEqual(o.totalCents, 2500)
  assert.ok(o.number >= 43)
})

test('a sent and accepted quote splits the final total, including the original extras', async () => {
  const { store, listOrders, DEFAULT_CONFIG } = await load()
  const { orderView, claimSlot, getOrder, retotal } = await import('./orders')
  const existing = (await listOrders()).find((o) => o.clientId === 'c')!
  const order = {
    ...existing, id: 'quote-test', type: 'edit', clientId: 'quote-client',
    lines: [{ label: 'base', cents: 4000 }, { label: 'extras', cents: 3500 }],
    totalCents: 7500, quote: { cents: 8000, state: 'sent' as const },
    payments: { deposit: { cents: 3750, paid: false }, rest: { cents: 3750, paid: false } },
  }
  await store.hset('orders', order.id, order)
  const view = await orderView(DEFAULT_CONFIG, order)
  assert.equal(view.order.totalCents, 8000)
  assert.equal(view.order.payments.deposit.cents, 4000)
  assert.equal(view.order.payments.rest.cents, 4000)
  assert.equal((await getOrder(order.id))?.totalCents, 7500) // estimate still available to the owner
  assert.equal((await claimSlot(DEFAULT_CONFIG, order.id, 7500)).ok, false)
  assert.deepEqual(await claimSlot(DEFAULT_CONFIG, order.id, 8000), { ok: true })
  assert.equal((await claimSlot(DEFAULT_CONFIG, order.id, 8000)).ok, false)
  const accepted = (await getOrder(order.id))!
  assert.equal(accepted.quote?.state, 'accepted')
  assert.equal(accepted.totalCents, 8000)
  assert.equal(accepted.payments.deposit.cents, 4000)
  assert.equal(accepted.payments.rest.cents, 4000)
  assert.deepEqual(accepted.lines, [{ label: 'quote', cents: 8000 }])
  const revised = retotal({ ...accepted, lines: [...accepted.lines, { label: 'extra round', cents: 501 }], payments: { ...accepted.payments, deposit: { cents: 4000, paid: true } } })
  assert.equal(revised.payments.deposit.cents, 4000)
  assert.equal(revised.payments.rest.cents, 4501)
})

test('new commission notifications target the configured owner through the bot queue', async () => {
  const { store, listOrders } = await load()
  const { saveOwner } = await import('./watch')
  const { notifyOwner } = await import('./notify')
  const { takeDms } = await import('./bot')
  process.env.BOT_WAKE_URL = ''
  process.env.COMMISSIONS_URL = 'https://reokiy.s7lver.xyz/c'
  const order = (await listOrders()).find((o) => o.clientId === 'c')!
  await saveOwner('123456789012345678')
  await notifyOwner('order', order)
  await notifyOwner('message', order, 'hello from the customer')
  await notifyOwner('payment', order, 'deposit claimed')
  const [dm, message, payment] = await takeDms()
  assert.equal(message.clientId, '123456789012345678')
  assert.equal(message.embed?.description, 'hello from the customer')
  assert.equal(payment.clientId, '123456789012345678')
  assert.equal(dm.clientId, '123456789012345678')
  assert.equal(dm.embed?.title, `new order #${String(order.number).padStart(4, '0')}`)
  assert.equal(dm.embed?.banner, 'welcome')
  assert.equal(message.embed?.banner, 'message')
  assert.equal(payment.embed?.banner, 'paid')
  assert.equal(dm.embed?.author, 'reokiy commissions')
  assert.equal(dm.embed?.button?.url, 'https://reokiy.s7lver.xyz/admin/commissions')
  assert.equal(dm.orderId, undefined) // failed owner DMs should not add a customer-facing event
  assert.equal(await store.llen('dmq'), 0)
})

test('payment DMs report the amount received and the unpaid balance', async () => {
  const { listOrders } = await load()
  const { dmEmbed } = await import('./embeds')
  const accepted = (await listOrders()).find((o) => o.id === 'quote-test')!
  const order = { ...accepted, totalCents: 11500, payments: { deposit: { cents: 5750, paid: true }, rest: { cents: 5750, paid: false } } }
  const deposit = dmEmbed(order, { title: 'payment received', body: 'deposit received', payment: 'deposit' })
  assert.equal(deposit.fields?.find((f) => f.name === 'deposit received')?.value, '€57.50')
  assert.equal(deposit.fields?.find((f) => f.name === 'paid so far')?.value, '€57.50')
  assert.equal(deposit.fields?.find((f) => f.name === 'remaining balance')?.value, '€57.50')
  assert.equal(deposit.fields?.find((f) => f.name === 'order total')?.value, '€115')
  const final = dmEmbed({ ...order, payments: { ...order.payments, rest: { cents: 5750, paid: true } } }, { title: 'payment received', body: 'all paid', payment: 'rest' })
  assert.equal(final.fields?.find((f) => f.name === 'final payment received')?.value, '€57.50')
  assert.equal(final.fields?.find((f) => f.name === 'paid so far')?.value, '€115')
  assert.equal(final.fields?.find((f) => f.name === 'remaining balance')?.value, '€0')
})

test('cancellation records one event and queues one customer DM, including when retried', async () => {
  const { store, listOrders, DEFAULT_CONFIG } = await load()
  const { cancelAndNotify } = await import('./notify')
  const { getOrder, latestOrder, Refused } = await import('./orders')
  const { takeDms } = await import('./bot')
  process.env.BOT_WAKE_URL = ''
  const existing = (await listOrders()).find((o) => o.clientId === 'c')!
  const order = { ...existing, id: 'cancel-1', clientId: 'cancel-client', status: 'new' }
  await store.hset('orders', order.id, order)
  const results = await Promise.all([cancelAndNotify(DEFAULT_CONFIG, order.id, 'owner'), cancelAndNotify(DEFAULT_CONFIG, order.id, 'owner')])
  assert.equal(results.filter((r) => r.changed).length, 1)
  const saved = (await getOrder(order.id))!
  assert.equal(saved.status, 'cancelled')
  assert.equal(saved.events.filter((e) => e.status === 'cancelled').length, 1)
  assert.equal((await latestOrder(order.clientId))?.id, order.id)
  const dms = await takeDms()
  assert.equal(dms.length, 1)
  assert.equal(dms[0].clientId, order.clientId)
  assert.match(dms[0].embed?.title ?? '', /order cancelled/)
  assert.match(dms[0].embed?.button?.url ?? '', /\?o=cancel-1$/)
  const paidOrder = { ...order, id: 'cancel-2', payments: { ...order.payments, deposit: { ...order.payments.deposit, paid: true } } }
  await store.hset('orders', paidOrder.id, paidOrder)
  await assert.rejects(cancelAndNotify(DEFAULT_CONFIG, paidOrder.id, 'client'), Refused)
  assert.equal(await store.llen('dmq'), 0)
  const quoteOrder = { ...order, id: 'cancel-3', quote: { cents: 8000, state: 'sent' as const } }
  await store.hset('orders', quoteOrder.id, quoteOrder)
  assert.equal((await cancelAndNotify(DEFAULT_CONFIG, quoteOrder.id, 'quote', 8000)).changed, true)
  assert.equal((await getOrder(quoteOrder.id))?.quote?.state, 'declined')
  assert.match((await takeDms())[0].embed?.description ?? '', /declined the quote/)
})

test('commission gifts use the redeem configuration and are accessible only to their buyer', async () => {
  const { store, listOrders } = await load()
  const { createCode, getCode } = await import('../codes')
  const { deliveryOrderFor, redeemDelivery } = await import('./delivery')
  const original = (await listOrders()).find((o) => o.clientId === 'c')!
  const id = 'gift-order'
  const entry = await createCode({ code: 'RK-TEST-GIFT', label: 'test', rewardType: 'link', rewardContent: 'https://example.com/gift', rewardTitle: 'your model', maxUses: 1, deliveryOrderId: id })
  await store.hset('orders', id, { ...original, id, delivery: { codeId: entry.id } })
  assert.equal((await deliveryOrderFor(entry))?.id, id)
  assert.equal(await redeemDelivery(id, 'another-client', entry.code), null)
  assert.equal(await redeemDelivery(id, original.clientId, 'wrong-code'), null)
  const gift = await redeemDelivery(id, original.clientId, entry.code)
  assert.equal(gift?.giftAnimation, true)
  assert.equal(gift?.rewardContent, entry.rewardContent)
  assert.equal((await getCode(entry.id))?.useCount, 1)
  assert.equal((await redeemDelivery(id, original.clientId, entry.code))?.rewardContent, entry.rewardContent)
  assert.equal((await getCode(entry.id))?.useCount, 1)
})

test('the customer order picker includes every active owned order and excludes finished and cancelled orders', async () => {
  const { listOrders, DEFAULT_CONFIG } = await load()
  const { activeOrderSummaries } = await import('./orders')
  const original = (await listOrders()).find((o) => o.clientId === 'c')!
  const finished = DEFAULT_CONFIG.statuses.find((s) => s.finished)!
  const orders = [
    { ...original, id: 'one', status: 'new', createdAt: 1 },
    { ...original, id: 'two', status: 'new', createdAt: 2 },
    { ...original, id: 'finished', status: finished.id },
    { ...original, id: 'cancelled', status: 'cancelled' },
    { ...original, id: 'other', clientId: 'other' },
  ]
  const summaries = await activeOrderSummaries(DEFAULT_CONFIG, orders, original.clientId)
  assert.deepEqual(summaries.map((o) => o.id), ['two', 'one'])
})

test('the legacy €10 privacy option now costs €5 for new quotes', async () => {
  const { getConfig, saveConfig, DEFAULT_CONFIG } = await load()
  await saveConfig({ ...DEFAULT_CONFIG, contentVersion: 1, gallery: DEFAULT_CONFIG.gallery.map((o) => o.id === 'never' ? { ...o, priceCents: 1000 } : o) })
  const config = await getConfig()
  assert.equal(config.gallery.find((o) => o.id === 'never')?.priceCents, 500)
  const { priceDraft } = await import('./queue')
  const draft = photo()
  const lines = await priceDraft(config, { ...draft, rights: { ...draft.rights, gallery: 'never' } })
  assert.equal(lines.find((line) => line.label === 'keep it private')?.cents, 500)
})
