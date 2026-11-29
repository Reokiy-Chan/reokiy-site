for (const k of ['KV_REST_API_URL', 'KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN']) process.env[k] = ''
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
process.env.COMMISSIONS_DATA_DIR = mkdtempSync(path.join(tmpdir(), 'comm-disc-'))
process.env.CODES_DATA_DIR = mkdtempSync(path.join(tmpdir(), 'codes-disc-'))
import test from 'node:test'
import assert from 'node:assert'

test('two racing uses of a single-use code: one wins', async () => {
  const { createCode, consumeCode } = await import('../codes')
  const c = await createCode({ code: 'TENOFF', label: 'ten off', rewardType: 'discount', rewardContent: 'commission discount', discount: { cents: 1000 }, maxUses: 1 })
  assert.deepStrictEqual(await Promise.all([consumeCode(c.id), consumeCode(c.id)]), [true, false])
})
