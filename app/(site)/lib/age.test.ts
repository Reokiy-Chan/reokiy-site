import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ageFresh, AGE_TTL } from './age.ts'

test('age gate acceptance expires after 30 minutes', () => {
  const now = 1_000_000_000_000
  assert.equal(ageFresh(now - AGE_TTL + 1000, now), true)
  assert.equal(ageFresh(now - AGE_TTL - 1, now), false)
  assert.equal(ageFresh(0, now), false)
})
