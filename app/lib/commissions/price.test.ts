import test from 'node:test'
import assert from 'node:assert'
import { DEFAULT_CONFIG as cfg } from './defaults'
import { priceLines, totalCents, canReach, validateDraft, ideaBoothIds } from './price'
import type { Draft } from './types'

const base: Draft = {
  type: null, idea: '', values: {}, refs: [], extras: [], date: '',
  rights: { usage: 'personal', gallery: 'yes', credit: '', gift: false, giftTo: '' }, adult: true, terms: true,
}
const photo = (o: Partial<Draft> = {}): Draft => ({ ...base, type: 'photo', idea: 'a rooftop', values: { qty: 8 }, ...o })
const BOOTH = 'https://booth.pm/ja/items/4410023'
const edit = (o: Partial<Draft> = {}): Draft => ({
  ...base, type: 'edit', idea: `swap the hoodie ${BOOTH}`,
  values: { base: 'https://booth.pm/ja/items/5123877', opts: ['sps', 'toggles-outfit-swap'] }, ...o,
})

test('photo set totals match the mockup', () => {
  const d = photo({ extras: ['skip-the-line', 'raw-files'], rights: { ...base.rights, usage: 'socials' } })
  const lines = priceLines(cfg, d, {})
  assert.deepStrictEqual(lines.map((l) => [l.label, l.cents]), [['base · 5 photos', 2500], ['+3 photos', 900], ['skip the line', 1500], ['raw files', 600]])
  assert.strictEqual(totalCents(lines), 5500)
})
test('edit with options and a booth asset from the idea', () => {
  const lines = priceLines(cfg, edit(), { '4410023': 500 })
  assert.strictEqual(totalCents(lines), 8000)
  assert.deepStrictEqual(lines.find((l) => l.label.startsWith('asset · ')), { label: 'asset · #4410023', cents: 500 })
})
test('usage prices only where the type has rights.usage', () => {
  const r = { ...base.rights, usage: 'commercial' }
  assert.ok(!priceLines(cfg, edit({ rights: r }), { '4410023': 500 }).some((l) => l.label === 'commercial use'))
  assert.strictEqual(priceLines(cfg, photo({ rights: r }), {}).find((l) => l.label === 'commercial use')?.cents, 2000)
})
test('gallery never adds keep it private', () => {
  const l = priceLines(cfg, photo({ rights: { ...base.rights, gallery: 'never' } }), {}).find((x) => x.label === 'keep it private')
  assert.strictEqual(l?.cents, 1000)
})
test('unknown booth price is flagged', () => {
  const d = edit({ idea: 'x', values: { base: BOOTH, assets: [BOOTH] } })
  assert.deepStrictEqual(priceLines(cfg, d, { '4410023': null }).at(-1), { label: 'asset · #4410023', cents: 0, flag: 'priceUnknown' })
  assert.deepStrictEqual(priceLines(cfg, d, {}).at(-1)?.flag, 'priceUnknown')
})
test('the same asset in idea and field counts once', () => {
  const d = edit({ values: { base: BOOTH, assets: [BOOTH] } })
  assert.strictEqual(priceLines(cfg, d, { '4410023': 500 }).filter((l) => l.label.startsWith('asset')).length, 1)
})
test('client prices in values are ignored', () => {
  const d = photo({ extras: ['raw-files'] })
  const clean = totalCents(priceLines(cfg, d, {}))
  d.values = { ...d.values, price: 1, total: 1, priceCents: 1 }
  assert.strictEqual(totalCents(priceLines(cfg, d, {})), clean)
})
test('canReach', () => {
  assert.strictEqual(canReach(cfg, photo({ idea: '' }), 2), false)
  assert.strictEqual(canReach(cfg, photo({ idea: '' }), 1), true)
  assert.strictEqual(canReach(cfg, base, 1), false)
  assert.strictEqual(canReach(cfg, edit({ values: { base: 'https://example.com/x' } }), 3), false)
  assert.strictEqual(canReach(cfg, edit({ values: {} }), 3), false)
  assert.strictEqual(canReach(cfg, edit(), 3), true)
  assert.strictEqual(canReach(cfg, photo(), 5), true)
})
test('validateDraft', () => {
  assert.deepStrictEqual(validateDraft(cfg, photo()), { ok: true })
  assert.deepStrictEqual(validateDraft(cfg, edit({ rights: { ...base.rights, usage: 'commercial' } })), { ok: true })
  assert.strictEqual(validateDraft(cfg, photo({ values: { format: ['5:4'] } })).ok, false)
  assert.strictEqual(validateDraft(cfg, photo({ values: { qty: 21 } })).ok, false)
  assert.strictEqual(validateDraft(cfg, photo({ values: { qty: 4 } })).ok, false)
  assert.strictEqual(validateDraft(cfg, photo({ extras: ['nope'] })).ok, false)
  assert.strictEqual(validateDraft(cfg, edit({ values: { base: 'https://example.com/x' } })).ok, false)
  assert.strictEqual(validateDraft(cfg, edit({ values: { base: BOOTH, assets: ['https://example.com/x'] } })).ok, false)
  assert.strictEqual(validateDraft(cfg, edit({ values: { base: BOOTH, files: BOOTH } })).ok, false)
  assert.strictEqual(validateDraft(cfg, photo({ adult: false })).ok, false)
})
test('ideaBoothIds', () => {
  assert.deepStrictEqual(ideaBoothIds(`a ${BOOTH} b ${BOOTH} c https://booth.pm/en/items/55 d https://x.com/items/9`), ['4410023', '55'])
})
