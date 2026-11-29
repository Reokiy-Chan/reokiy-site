import test from 'node:test'
import assert from 'node:assert'
import { canCommissions } from './can'

test('the commissions room: root, owner and commissions holders only', () => {
  assert.ok(canCommissions({ r: 'root', p: 'all' }))
  assert.ok(canCommissions({ r: 'user', p: ['commissions'] }))
  assert.ok(canCommissions({ r: 'user', p: ['owner'] }))
  assert.ok(!canCommissions({ r: 'user', p: ['admin'] }))
  assert.ok(!canCommissions({ r: 'user', p: [] }))
})
