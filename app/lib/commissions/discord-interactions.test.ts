import assert from 'node:assert/strict'
import { generateKeyPairSync, sign } from 'node:crypto'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'

for (const key of ['KV_REST_API_URL', 'KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'COMMISSIONS_WEBHOOK_URL']) process.env[key] = ''
process.env.COMMISSIONS_DATA_DIR = mkdtempSync(path.join(tmpdir(), 'comm-discord-'))

test('Discord interactions verify exact bytes, signing key and timestamp', async () => {
  const { verifyDiscordSignature } = await import('./discord-interactions')
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  const key = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('hex')
  const body = Buffer.from('{"type":1}')
  const timestamp = String(Math.floor(Date.now() / 1000))
  const signature = sign(null, Buffer.concat([Buffer.from(timestamp), body]), privateKey).toString('hex')
  assert.equal(verifyDiscordSignature(body, timestamp, signature, key), true)
  assert.equal(verifyDiscordSignature(Buffer.from('{"type":2}'), timestamp, signature, key), false)
  assert.equal(verifyDiscordSignature(body, timestamp, '0'.repeat(128), key), false)
  assert.equal(verifyDiscordSignature(body, timestamp, signature, key, Date.now() + 301_000), false)
})

test('command options accept commission text and Discord images', async () => {
  const { commandMessage, pickMessage } = await import('./discord-interactions')
  assert.deepEqual(commandMessage({ name: 'message', options: [{ name: 'text', value: ' hi ' }, { name: 'order', value: 43 }] }), { text: 'hi', orderNumber: 43 })
  assert.equal(commandMessage({ name: 'message', options: [{ name: 'text', value: '   ' }] }), null)
  assert.equal(commandMessage({ name: 'message', options: [{ name: 'text', value: 'hi' }, { name: 'order', value: -1 }] }), null)
  assert.deepEqual(commandMessage({ name: 'message', options: [{ name: 'image', value: '123' }], resolved: { attachments: { '123': { url: 'https://cdn.discordapp.com/attachments/123/test.png', content_type: 'image/png' } } } }), { text: '(image)', images: ['https://cdn.discordapp.com/attachments/123/test.png'] })
  assert.equal(commandMessage({ name: 'message', options: [{ name: 'image', value: '123' }], resolved: { attachments: { '123': { url: 'https://example.com/image.png', content_type: 'image/png' } } } }), null)
  assert.deepEqual(pickMessage('pick:43:123456789012345678'), { orderId: '43', messageId: '123456789012345678' })
  assert.equal(pickMessage('pick:43'), null)
})

test('Discord messages are owned, respect bans and can only reach one order per message ID', async () => {
  const { inbound } = await import('./bot')
  const { store } = await import('./store')
  const clientId = '123456789012345678'
  const other = '223456789012345678'
  for (const [number, id] of [[43, clientId], [44, clientId], [45, other]] as const) {
    await store.hset('orders', String(number), { id: String(number), number, clientId: id, type: 'photo', status: 'new', createdAt: number, thread: [], events: [] })
  }
  const choice = await inbound(clientId, 'pick a commission')
  assert.equal(choice.ok, false)
  assert.equal(!choice.ok && choice.reason, 'choose')
  const foreign = await inbound(clientId, 'cannot use another customer order', { orderNumber: 45 })
  assert.equal(!foreign.ok && foreign.reason, 'choose')
  const discordId = '323456789012345678'
  const [a, b] = await Promise.all([
    inbound(clientId, 'a private message', { orderNumber: 43, discordId }),
    inbound(clientId, 'a private message', { orderNumber: 44, discordId }),
  ])
  assert.ok(a.ok && b.ok)
  assert.equal(a.orderId, b.orderId)
  const orders = Object.values(await store.hgetall<{ thread: unknown[] }>('orders'))
  assert.equal(orders.reduce((sum, o) => sum + o.thread.length, 0), 1)
  await store.hset('banned', clientId, { until: null })
  const banned = await inbound(clientId, 'blocked', { orderNumber: 43 })
  assert.deepEqual(banned, { ok: false, reason: 'banned' })
})
