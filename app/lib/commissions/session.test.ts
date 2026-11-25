import { test } from 'node:test'
import assert from 'node:assert/strict'
import { signClient, verifyClient, safeReturnTo } from './session'

const S = 'test-secret'
const c = { id: '1', name: 'mochi', avatar: null }

test('tampered or expired token returns null', () => {
  const tok = signClient(c, S)
  const [, sig] = tok.split('.')
  const forged = Buffer.from(JSON.stringify({ ...c, id: '2', iat: Date.now() })).toString('base64url')
  assert.equal(verifyClient(`${forged}.${sig}`, S), null)
  assert.equal(verifyClient(signClient({ ...c, iat: Date.now() - 31 * 86400_000 }, S), S), null)
})

test('returnTo of an external url is rejected', () => {
  assert.equal(safeReturnTo('https://evil.com'), '/')
  assert.equal(safeReturnTo('//evil.com'), '/')
  for (const bad of ['/\t/evil.com', '/\n/evil.com', '/\\evil.com', 'https://reokiy.com.evil.com', 'javascript:alert(1)'])
    assert.equal(safeReturnTo(bad), '/', JSON.stringify(bad))
  assert.equal(safeReturnTo('/c'), '/c')
  assert.equal(safeReturnTo('https://commissions.reokiy.com/c'), 'https://commissions.reokiy.com/c')
})
