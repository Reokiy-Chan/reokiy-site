for (const k of ['KV_REST_API_URL', 'KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN']) process.env[k] = ''
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
process.env.COMMISSIONS_DATA_DIR = mkdtempSync(path.join(tmpdir(), 'comm-'))
import test from 'node:test'
import assert from 'node:assert'

const load = () => import('./booth')
const json = (o: unknown, status = 200) => (async () => new Response(JSON.stringify(o), { status })) as unknown as typeof fetch
const item = { name: 'Pastel Hoodie', shop: { name: 'mochi atelier' }, images: [{ original: 'https://img/x.jpg' }], variations: [{ price: 1500 }] }

test('toEurCents rounds up to a whole euro', async () => {
  const { toEurCents } = await load()
  assert.strictEqual(toEurCents(1500, 0.0062), 1000)
})
test('reads an item, then serves it from the cache', async () => {
  const { boothItem } = await load()
  let calls = 0
  const f = (async () => { calls++; return new Response(JSON.stringify(item)) }) as unknown as typeof fetch
  const want = { id: '111', name: 'Pastel Hoodie', shop: 'mochi atelier', priceJpy: 1500, img: 'https://img/x.jpg' }
  assert.deepStrictEqual(await boothItem('111', f), want)
  assert.deepStrictEqual(await boothItem('111', f), want)
  assert.strictEqual(calls, 1)
})
test('404 gives null', async () => {
  const { boothItem } = await load()
  assert.strictEqual(await boothItem('222', json({}, 404)), null)
})
test('a timeout gives null', async () => {
  const { boothItem } = await load()
  const hang = (() => new Promise(() => {})) as unknown as typeof fetch
  assert.strictEqual(await boothItem('333', hang, 50), null)
})
test('a price that is not a number gives priceJpy null', async () => {
  const { boothItem } = await load()
  const r = await boothItem('444', json({ name: 'x', price: 'free' }))
  assert.strictEqual(r?.priceJpy, null)
})
test('a non-numeric id never fetches', async () => {
  const { boothItem } = await load()
  let called = false
  const f = (async () => { called = true; return new Response('{}') }) as unknown as typeof fetch
  assert.strictEqual(await boothItem('abc', f), null)
  assert.strictEqual(await boothItem('../1', f), null)
  assert.strictEqual(called, false)
})
