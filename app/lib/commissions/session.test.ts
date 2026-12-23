import { test } from 'node:test'
import assert from 'node:assert/strict'
import { signClient, verifyClient, safeReturnTo, clientCookieOptions } from './session'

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
  assert.equal(safeReturnTo('https://reokiy.s7lver.xyz/c'), 'https://reokiy.s7lver.xyz/c')
  assert.equal(safeReturnTo('https://commissions.reokiy.s7lver.xyz/c'), 'https://commissions.reokiy.s7lver.xyz/c')
  assert.equal(safeReturnTo('https://reokiy-site.vercel.app/c'), 'https://reokiy-site.vercel.app/c')
  for (const bad of ['https://reokiy.s7lver.xyz.evil.com/c', 'https://other.s7lver.xyz/c', 'https://evil.vercel.app/c']) assert.equal(safeReturnTo(bad), '/')
})

test('session cookies are scoped to the site family and otherwise host-only', () => {
  assert.equal(clientCookieOptions('https://commissions.reokiy.com').domain, '.reokiy.com')
  assert.equal(clientCookieOptions('https://reokiy.s7lver.xyz').domain, '.reokiy.s7lver.xyz')
  assert.equal(clientCookieOptions('https://commissions.reokiy.s7lver.xyz').domain, '.reokiy.s7lver.xyz')
  assert.equal(clientCookieOptions('https://reokiy-site.vercel.app').domain, undefined)
  assert.equal(clientCookieOptions('https://reokiy-site.vercel.app').secure, true)
})
