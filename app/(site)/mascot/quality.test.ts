import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Governor, readForced, loadSaved, startLevel, type Level, type GovEvent } from './quality.ts'

type Sim = { gov: Governor; ev: GovEvent[]; t: number }
const mk = (level: Level = 4, cap: Level = 4): Sim => {
  const ev: GovEvent[] = []
  return { gov: new Governor({ level, cap, now: 0, onChange: (e) => ev.push(e) }), ev, t: 0 }
}
/** Feeds one sample every `iv` ms from sim.t up to `to` (ms). */
const feed = (s: Sim, to: number, iv: number | null, work: number, step = iv ?? 16.7) => {
  while (s.t < to) {
    s.t += step
    s.gov.sample({ now: s.t, iv, work })
  }
}

test('warmup: the first second is ignored', () => {
  const s = mk()
  feed(s, 900, 40, 3)
  assert.equal(s.gov.level, 4)
})

test('drops one level after 2 s of struggle, with a cooldown before the next', () => {
  const s = mk()
  feed(s, 3000, 16.7, 3)
  assert.equal(s.ev.length, 0)
  feed(s, 3000 + 2700, 30, 3)
  assert.equal(s.ev.length, 1)
  const d = s.ev[0].at - 3000
  assert.ok(d >= 2000 && d <= 2600, `drop after ${d}`)
  feed(s, s.ev[0].at + 2900, 30, 3)
  assert.equal(s.ev.length, 1)
})

test('isolated spikes are ignored', () => {
  const s = mk()
  for (let t = 0; t < 10000; t += 500) {
    feed(s, s.t + 500, 16.7, 3)
    s.t += 150
    s.gov.sample({ now: s.t, iv: 150, work: 3 })
  }
  assert.equal(s.ev.length, 0)
  assert.ok(s.gov.snapshot().ignored > 0)
})

test('a resume gap (hidden tab) is ignored together with the next 500 ms', () => {
  const s = mk()
  feed(s, 2000, 16.7, 3)
  s.t += 2000
  s.gov.sample({ now: s.t, iv: 2000, work: 3 })
  feed(s, s.t + 400, 40, 3, 40)
  assert.equal(s.ev.length, 0)
  assert.equal(s.gov.level, 4)
})

test('rises after 12 s of comfort, never within 20 s of a drop', () => {
  const s = mk(2, 4)
  feed(s, 11400, 8, 2, 8)
  assert.equal(s.gov.level, 2)
  feed(s, 14000, 8, 2, 8)
  assert.equal(s.gov.level, 3)
  assert.ok(s.ev[0].at >= 11500)

  const d = mk()
  feed(d, 4500, 30, 3, 30)
  assert.equal(d.gov.level, 3)
  const at = d.ev[0].at
  feed(d, at + 19000, 8, 2, 8)
  assert.equal(d.gov.level, 3, 'no rise before 20 s')
  feed(d, at + 26000, 8, 2, 8)
  assert.equal(d.gov.level, 4)
})

test('flip-flop: a rise that fails within 15 s lowers the cap', () => {
  const s = mk(3, 4)
  feed(s, 14000, 8, 2, 8)
  assert.equal(s.gov.level, 4)
  const n0 = s.ev.length
  while (s.ev.length === n0 && s.t < 40000) feed(s, s.t + 100, 30, 3, 30)
  assert.equal(s.gov.level, 3)
  assert.ok(s.t - 14000 < 15000)
  assert.equal(s.gov.snapshot().cap, 3)
  feed(s, s.t + 60000, 8, 2, 8)
  assert.equal(s.gov.level, 3)
})

test('no gain (browser capped at 30 fps): drops, drops, goes back up and freezes', () => {
  const s = mk()
  feed(s, 30000, 33.3, 1, 33.3)
  const levels = s.ev.map((e) => e.to)
  assert.deepEqual(levels, [3, 2, 3])
  assert.equal(s.gov.snapshot().frozen, true)
  const n = s.ev.length
  feed(s, s.t + 60000, 33.3, 1, 33.3)
  feed(s, s.t + 60000, 8, 1, 8)
  assert.equal(s.ev.length, n)
})

test('capped mode (iv = null) judges by work only', () => {
  const d = mk()
  feed(d, 6000, null, 12, 16.7)
  assert.ok(d.gov.level < 4)
  const u = mk(2, 4)
  feed(u, 14000, null, 2, 16.7)
  assert.equal(u.gov.level, 3)
})

test('force pins the level; null returns to automatic', () => {
  const s = mk()
  s.gov.force(1, 0)
  assert.equal(s.gov.level, 1)
  assert.equal(s.gov.snapshot().forced, true)
  feed(s, 8000, 40, 20, 40)
  feed(s, 40000, 6, 1, 6)
  assert.equal(s.gov.level, 1)
  s.gov.force(null, s.t)
  assert.equal(s.gov.snapshot().forced, false)
  feed(s, s.t + 20000, 6, 1, 6)
  assert.equal(s.gov.level, 2)
})

test('forced level, saved state and start level helpers', () => {
  assert.equal(readForced('?q=2'), 2)
  assert.equal(readForced('?q=9'), null)
  assert.equal(readForced(''), null)
  const now = 10_000_000_000
  const ok = JSON.stringify({ v: 1, level: 2, cap: 3, t: now - 1000 })
  assert.deepEqual(loadSaved(now, { getItem: () => ok }), { level: 2, cap: 3 })
  assert.equal(loadSaved(now, { getItem: () => JSON.stringify({ v: 1, level: 2, cap: 3, t: now - 8 * 24 * 3600 * 1000 }) }), null)
  assert.equal(loadSaved(now, { getItem: () => '{broken' }), null)
  assert.deepEqual(startLevel({ saved: null, cores: 4, lite: false }), { level: 3, cap: 4 })
  assert.deepEqual(startLevel({ saved: null, cores: 8, lite: false }), { level: 4, cap: 4 })
  assert.equal(startLevel({ saved: null, cores: 8, lite: true }).cap, 3)
})
