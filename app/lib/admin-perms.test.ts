import test from 'node:test'
import assert from 'node:assert'
import { canAdmin, canOwner } from './admin-perms.ts'

test('console gates: root and owner everything, admin the panel, commissions holders neither', () => {
  assert.ok(canAdmin({ r: 'root', p: 'all' }) && canOwner({ r: 'root', p: 'all' }))
  assert.ok(canAdmin({ r: 'user', p: ['owner'] }) && canOwner({ r: 'user', p: ['owner'] }))
  assert.ok(canAdmin({ r: 'user', p: ['admin'] }) && !canOwner({ r: 'user', p: ['admin'] }))
  assert.ok(!canAdmin({ r: 'user', p: ['commissions'] }) && !canOwner({ r: 'user', p: ['commissions'] }))
  assert.ok(!canAdmin({ r: 'user', p: [] }) && !canAdmin(null))
})
