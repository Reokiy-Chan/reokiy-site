import { test } from 'node:test'
import assert from 'node:assert/strict'
import { slotKeyFor, splitKey } from './slotkey.ts'

test('slotKeyFor', () => {
  const s = { holdSign: { shared: true }, leanIn: {}, 'leanIn@gag:agegate': {} }
  assert.equal(slotKeyFor(s, 'holdSign', 'gag:agegate'), 'holdSign')
  assert.equal(slotKeyFor(s, 'holdSign', ''), 'holdSign')
  assert.equal(slotKeyFor(s, 'leanIn', 'gag:agegate'), 'leanIn@gag:agegate')
  assert.equal(slotKeyFor(s, 'leanIn', 'gag:other'), null)
  assert.equal(slotKeyFor(s, 'leanIn', ''), null)
  assert.equal(slotKeyFor(s, 'nope', 'x'), null)
})
test('splitKey', () => {
  assert.deepEqual(splitKey('a@b:c'), { pose: 'a', action: 'b:c' })
  assert.deepEqual(splitKey('a'), { pose: 'a', action: '' })
})
