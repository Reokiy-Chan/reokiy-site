for (const k of ['KV_REST_API_URL', 'KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN']) process.env[k] = ''
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
process.env.COMMISSIONS_DATA_DIR = mkdtempSync(path.join(tmpdir(), 'comm-'))
import test from 'node:test'
import assert from 'node:assert'

// dynamic imports so the env above is set first
const load = async () => ({ ...(await import('./store')), ...(await import('./config')), ...(await import('./defaults')) })

test('hset/hget round trip, hgetall, hdel', async () => {
  const { store, getConfig, saveConfig, DEFAULT_CONFIG } = await load()
  await store.hset('t', 'a', { n: 1 })
  assert.deepStrictEqual(await store.hget('t', 'a'), { n: 1 })
  assert.deepStrictEqual(await store.hgetall('t'), { a: { n: 1 } })
  await store.hdel('t', 'a')
  assert.strictEqual(await store.hget('t', 'a'), null)
})
test('lock is exclusive until released', async () => {
  const { store, getConfig, saveConfig, DEFAULT_CONFIG } = await load()
  const r = await store.lock('x', 5)
  assert.ok(r)
  assert.strictEqual(await store.lock('x', 5), null)
  await r()
  assert.ok(await store.lock('x', 5))
})
test('incr counts', async () => {
  const { store, getConfig, saveConfig, DEFAULT_CONFIG } = await load()
  assert.strictEqual(await store.incr('seq'), 1)
  assert.strictEqual(await store.incr('seq'), 2)
})
test('config defaults, then saved', async () => {
  const { store, getConfig, saveConfig, DEFAULT_CONFIG } = await load()
  assert.deepStrictEqual(await getConfig(), DEFAULT_CONFIG)
  await saveConfig({ ...DEFAULT_CONFIG, jpyToEur: 0.01 })
  assert.strictEqual((await getConfig()).jpyToEur, 0.01)
})
