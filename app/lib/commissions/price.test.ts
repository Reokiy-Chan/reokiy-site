import test from 'node:test'
import assert from 'node:assert'
import { DEFAULT_CONFIG as cfg } from './defaults'
import { priceLines, totalCents, canReach, validateDraft, ideaBoothIds, ideaMissing } from './price'
import type { Draft } from './types'

const base: Draft = {
  type: null, idea: '', values: {}, refs: [], extras: [], date: '',
  rights: { usage: 'personal', gallery: 'yes', credit: '', gift: false, giftTo: '' }, adult: true, terms: true,
}
const photo = (o: Partial<Draft> = {}): Draft => ({ ...base, type: 'photo', idea: 'a rooftop', values: { qty: 8 }, ...o })
const BOOTH = 'https://booth.pm/ja/items/4410023'
const edit = (o: Partial<Draft> = {}): Draft => ({
  ...base, type: 'edit', idea: `swap the hoodie ${BOOTH}`,
  values: { base: 'https://booth.pm/ja/items/5123877', opts: ['face-tracking', 'toggles-outfit-swap'], license: 'personal' }, ...o,
})

test('photo set totals match the mockup', () => {
  const d = photo({ extras: ['skip-the-line', 'raw-files'], rights: { ...base.rights, usage: 'socials' } })
  const lines = priceLines(cfg, d, {})
  assert.deepStrictEqual(lines.map((l) => [l.label, l.cents]), [['base · 5 photos', 2500], ['+3 photos', 900], ['skip the line', 1500], ['raw files', 600]])
  assert.strictEqual(totalCents(lines), 5500)
})
test('edit with options and a booth asset from the idea', () => {
  const lines = priceLines(cfg, edit(), { '4410023': 500 })
  assert.strictEqual(totalCents(lines), 8500)
  assert.deepStrictEqual(lines.find((l) => l.label.startsWith('asset · ')), { label: 'asset · #4410023', cents: 500 })
})
test('client prices in values are ignored', () => {
  const d = photo({ extras: ['raw-files'] })
  const clean = totalCents(priceLines(cfg, d, {}))
  d.values = { ...d.values, price: 1, total: 1, priceCents: 1 }
  assert.strictEqual(totalCents(priceLines(cfg, d, {})), clean)
})
test('validateDraft', () => {
  assert.deepStrictEqual(validateDraft(cfg, photo()), { ok: true })
  assert.deepStrictEqual(validateDraft(cfg, edit({ rights: { ...base.rights, usage: 'commercial' } })), { ok: true })
  assert.deepStrictEqual(validateDraft(cfg, edit({ values: { base: BOOTH, license: 'commercial' } })), { ok: true })
  assert.strictEqual(validateDraft(cfg, edit({ values: { base: BOOTH, license: 'creator' } })).ok, false)
  assert.strictEqual(validateDraft(cfg, edit({ values: { base: BOOTH } })).ok, false)
  assert.strictEqual(validateDraft(cfg, photo({ values: { format: ['5:4'] } })).ok, false)
  assert.strictEqual(validateDraft(cfg, photo({ values: { qty: 21 } })).ok, false)
  assert.strictEqual(validateDraft(cfg, photo({ values: { qty: 4 } })).ok, false)
  assert.strictEqual(validateDraft(cfg, photo({ extras: ['nope'] })).ok, false)
  assert.strictEqual(validateDraft(cfg, edit({ values: { base: 'https://example.com/x' } })).ok, false)
  assert.strictEqual(validateDraft(cfg, edit({ values: { base: BOOTH, assets: ['https://example.com/x'] } })).ok, false)
  assert.strictEqual(validateDraft(cfg, edit({ values: { base: BOOTH, files: BOOTH } })).ok, false)
  assert.strictEqual(validateDraft(cfg, photo({ adult: false })).ok, false)
})
test('the avatar checklist needs eye color and hair once it is used', () => {
  const t = cfg.types.find((x) => x.key === 'edit')
  assert.deepStrictEqual(ideaMissing(t, 'eye color: \nhair: \nfreckles: '), ['eye color', 'hair'])
  assert.deepStrictEqual(ideaMissing(t, 'eye color: pink\nhair: black'), [])
  assert.strictEqual(validateDraft(cfg, edit({ idea: 'eye color: \nhair: \noutfit 1: ' })).ok, false)
  assert.deepStrictEqual(validateDraft(cfg, edit({ idea: 'eye color: pink\nhair: black, booth link' })), { ok: true })
  assert.deepStrictEqual(ideaMissing(cfg.types.find((x) => x.key === 'photo'), ''), [])
})
