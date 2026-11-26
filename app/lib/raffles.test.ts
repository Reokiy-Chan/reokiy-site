import test from 'node:test'
import assert from 'node:assert'
import { drawOne } from './raffles'

const e = (n: string) => ({ discordUsername: n, enteredAt: '' })

test('a draw only picks entrants who have not won and are not banned, every one equally', () => {
  const entries = [e('a'), e('b'), e('c'), e('d')]
  const seen = new Set<string>()
  for (let i = 0; i < 4; i++) seen.add(drawOne(entries, new Set(['a']), new Set(['b']), (n) => i % n)!.discordUsername)
  assert.deepEqual([...seen].sort(), ['c', 'd'])
  assert.equal(drawOne(entries, new Set(['a', 'b', 'c']), new Set(['D'.toLowerCase()])), null)
})

test('concurrent entries by one account do not double-enter; ended raffles reject', async () => {
  const { createRaffle, enterRaffle, listRaffles, deleteRaffle } = await import('./raffles')
  const r = await createRaffle({ title: 't', description: '', prizes: [], autoEnd: false })
  const past = await createRaffle({ title: 'p', description: '', prizes: [], autoEnd: true, endsAt: new Date(Date.now() - 1000).toISOString() })
  try {
    const res = await Promise.all([1, 2, 3].map(() => enterRaffle(r.id, 'Name', '', '123')))
    assert.equal(res.filter(x => x.ok).length, 1)
    assert.equal((await listRaffles()).find(x => x.id === r.id)!.entries.length, 1)
    assert.equal((await enterRaffle(past.id, 'Z', '', '9')).error, 'ended')
  } finally { await deleteRaffle(r.id); await deleteRaffle(past.id) }
})
