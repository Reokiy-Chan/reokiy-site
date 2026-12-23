import assert from 'node:assert/strict'
import { createHmac, randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { test } from 'node:test'
import { createWakeServer } from './http.mjs'

test('only fresh signed wake requests can trigger queue checks', async () => {
  const secret = randomBytes(32).toString('hex')
  let wakes = 0
  const server = createWakeServer(secret, () => { wakes++ })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const url = `http://127.0.0.1:${server.address().port}`
  const signed = (timestamp = String(Date.now()), path = '/wake') => {
    const nonce = randomBytes(16).toString('hex')
    const signature = createHmac('sha256', secret).update(`POST\n${path}\n${timestamp}\n${nonce}\n`).digest('hex')
    return { 'x-bot-timestamp': timestamp, 'x-bot-nonce': nonce, 'x-bot-signature': signature }
  }
  const request = async (path, init) => {
    const response = await fetch(url + path, init)
    await response.json()
    return response.status
  }
  try {
    assert.equal(await request('/health'), 200)
    assert.equal(await request('/wake', { method: 'POST' }), 401)
    assert.equal(await request('/wake', { method: 'POST', headers: signed(String(Date.now() - 301_000)) }), 401)
    assert.equal(await request('/wake', { method: 'POST', headers: signed(undefined, '/wrong') }), 401)
    assert.equal(await request('/wake', { method: 'POST', headers: signed(), body: '{}' }), 401)
    const headers = signed()
    assert.equal(await request('/wake', { method: 'POST', headers }), 202)
    assert.equal(await request('/wake', { method: 'POST', headers }), 401)
    assert.equal(wakes, 1)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})
