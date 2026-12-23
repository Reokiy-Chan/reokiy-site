import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ageFresh, AGE_TTL, ageCookieScope } from './age.ts'

test('age gate acceptance expires after 30 minutes', () => {
  const now = 1_000_000_000_000
  assert.equal(ageFresh(now - AGE_TTL + 1000, now), true)
  assert.equal(ageFresh(now - AGE_TTL - 1, now), false)
  assert.equal(ageFresh(0, now), false)
})

test('age cookie uses a valid domain for each site family', () => {
  assert.equal(ageCookieScope('commissions.reokiy.s7lver.xyz', 'https:'), '; Secure; Domain=.reokiy.s7lver.xyz')
  assert.equal(ageCookieScope('reokiy.com', 'https:'), '; Secure; Domain=.reokiy.com')
  assert.equal(ageCookieScope('reokiy-site.vercel.app', 'https:'), '; Secure')
  assert.equal(ageCookieScope('localhost', 'http:'), '')
})
