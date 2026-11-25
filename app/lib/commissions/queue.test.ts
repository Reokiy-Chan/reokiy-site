for (const k of ['KV_REST_API_URL', 'KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN']) process.env[k] = ''
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
process.env.COMMISSIONS_DATA_DIR = mkdtempSync(path.join(tmpdir(), 'comm-queue-'))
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
