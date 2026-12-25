import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compareActivity } from './activity-comparison'

const previousFrom = '2026-01-01'
const currentFrom = '2026-01-31'
const through = '2026-03-01'
const days = Array.from({ length: 60 }, (_, i) => ({
  date: new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0, 10),
  visits: i < 30 ? 10 : 70,
  codes: i < 30 ? 1 : 2,
  visitsObserved: true,
}))

test('compares exact totals over two complete 30-day periods and excludes today', () => {
  const today = { date: '2026-03-02', visits: 900, codes: 99, visitsObserved: true }
  assert.deepEqual(compareActivity([...days, today], currentFrom, previousFrom, through, 'visits'), {
    current: 2100, previous: 300, deltaPct: 600,
  })
})

test('keeps the recorded total but suppresses growth for incomplete or backfilled visits', () => {
  const missing = compareActivity(days.slice(1), currentFrom, previousFrom, through, 'visits')
  assert.deepEqual(missing, { current: 2100, previous: 290, deltaPct: null })
  const partial = days.map((day, i) => i === 3 ? { ...day, visitsObserved: false } : day)
  assert.equal(compareActivity(partial, currentFrom, previousFrom, through, 'visits').deltaPct, null)
})

test('does not report percentage growth from a zero baseline', () => {
  const noCodes = days.map((day, i) => i < 30 ? { ...day, codes: 0 } : day)
  assert.deepEqual(compareActivity(noCodes, currentFrom, previousFrom, through, 'codes'), {
    current: 60, previous: 0, deltaPct: null,
  })
})
