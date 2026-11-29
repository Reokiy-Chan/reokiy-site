import test from 'node:test'
import assert from 'node:assert/strict'
import { safeAdminNext } from './adminNext'

test('safeAdminNext keeps admin paths and rejects everything else', () => {
  assert.equal(safeAdminNext('/admin/commissions'), '/admin/commissions')
  assert.equal(safeAdminNext('/admin/commissions/x?a=1'), '/admin/commissions/x?a=1')
  for (const bad of [null, '', '/', '/adminx', '//evil.com', '/admin/login', 'https://evil.com/admin', '/admin\\evil', '/admin/\nx', '/admin//../..//evil.com@x', 'javascript:alert(1)']) {
    const r = safeAdminNext(bad as string | null)
    assert.ok(r === null || (r.startsWith('/admin') && !r.startsWith('//')), JSON.stringify(bad))
  }
  for (const bad of [null, '', '/', '/adminx', '//evil.com', '/admin/login', 'https://evil.com/admin', '/admin\\evil', '/admin/\nx']) {
    assert.equal(safeAdminNext(bad as string | null), null, JSON.stringify(bad))
  }
})
