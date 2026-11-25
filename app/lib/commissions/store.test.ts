for (const k of ['KV_REST_API_URL', 'KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN']) process.env[k] = ''
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
process.env.COMMISSIONS_DATA_DIR = mkdtempSync(path.join(tmpdir(), 'comm-'))
import test from 'node:test'
import assert from 'node:assert'

// dynamic imports so the env above is set first
const load = async () => ({ ...(await import('./store')), ...(await import('./config')), ...(await import('./defaults')) })

test('lock is exclusive until released', async () => {
  const { store, getConfig, saveConfig, DEFAULT_CONFIG } = await load()
  const r = await store.lock('x', 5)
  assert.ok(r)
  assert.strictEqual(await store.lock('x', 5), null)
  await r()
  assert.ok(await store.lock('x', 5))
})
