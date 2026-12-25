import { test } from 'node:test'
import assert from 'node:assert/strict'
import { allowsSameOriginWrite } from './request-origin'

const host = new URL('https://reokiy.com/admin')

test('browser writes require a matching origin when the browser supplies one', () => {
  assert.equal(allowsSameOriginWrite('POST', host, new Headers({ origin: host.origin, 'sec-fetch-site': 'same-origin' })), true)
  assert.equal(allowsSameOriginWrite('PATCH', host, new Headers({ origin: 'https://commissions.reokiy.com', 'sec-fetch-site': 'same-site' })), false)
  assert.equal(allowsSameOriginWrite('DELETE', host, new Headers({ origin: 'https://example.com' })), false)
  assert.equal(allowsSameOriginWrite('POST', host, new Headers({ origin: 'null' })), false)
  assert.equal(allowsSameOriginWrite('POST', host, new Headers({ 'sec-fetch-site': 'cross-site' })), false)
})

test('normal reads and clients without browser origin headers still reach authentication', () => {
  assert.equal(allowsSameOriginWrite('GET', host, new Headers({ 'sec-fetch-site': 'cross-site' })), true)
  assert.equal(allowsSameOriginWrite('POST', host, new Headers()), true)
})
