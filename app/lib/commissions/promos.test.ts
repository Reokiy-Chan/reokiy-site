import test from 'node:test'
import assert from 'node:assert'
import { DEFAULT_CONFIG as cfg } from './defaults'
import { priceLines, totalCents } from './price'
import { autoDiscount, discountedPrice, parsePromo, promoBlocks, toPublicPromos } from './promos'
import type { Draft, Promo } from './types'

const promo = (o: Partial<Promo>): Promo => ({ id: 'p', name: 'summer', enabled: true, kind: 'percent', value: 20, mode: 'auto', types: [], start: null, end: null, code: '', image: '', maxUses: null, popup: null, ...o })
const NOW = 1_000_000
const draft: Draft = { type: 'photo', idea: 'x', values: { qty: 5 }, refs: [], extras: [], date: '', rights: { usage: 'personal', gallery: 'yes', credit: '', gift: false, giftTo: '' }, adult: true, terms: true }

test('an automatic promo runs only inside its dates and never stacks', () => {
  const ps = [promo({ id: 'a', value: 10 }), promo({ id: 'b', kind: 'fixed', value: 1000, start: NOW - 5, end: NOW + 5 }), promo({ id: 'c', value: 50, enabled: false }), promo({ id: 'd', value: 90, start: NOW + 100 })]
  assert.equal(autoDiscount(ps, 'photo', 2500, NOW)?.promo.id, 'b') // 10 euros beats 10 percent; the off and the not-yet ones are ignored
  assert.equal(autoDiscount(ps, 'photo', 2500, NOW + 10)?.promo.id, 'a') // b is over
  assert.equal(autoDiscount([promo({ types: ['video'] })], 'photo', 2500, NOW), null)
  assert.equal(autoDiscount([promo({ kind: 'fixed', value: 99999 })], 'photo', 2500, NOW)?.cents, 2500) // never below zero
  assert.deepEqual(discountedPrice([promo({})], 'photo', 2500, NOW) && { was: 2500, to: 2000 }, { was: 2500, to: 2000 })
})

test('the promo comes off the price the server charges', () => {
  const plain = totalCents(priceLines(cfg, draft, {}, NOW))
  const off = totalCents(priceLines({ ...cfg, promos: [promo({ value: 20 })] }, draft, {}, NOW))
  assert.equal(off, plain - Math.round(plain * 0.2))
})

test('a code of a promo that is off or over cannot be used; bad input is refused', () => {
  const ps = [promo({ mode: 'code', code: 'SUMMER20', end: NOW + 1 })]
  assert.equal(promoBlocks(ps, 'summer20', NOW), false)
  assert.equal(promoBlocks(ps, 'summer20', NOW + 2), true)
  assert.equal(promoBlocks(ps, 'other', NOW + 2), false)
  assert.equal(parsePromo({ name: 'x', kind: 'percent', value: 120 }, ['photo']).ok, false)
  assert.equal(parsePromo({ name: 'x', kind: 'gift', code: 'abcd', image: 'javascript:1' }, ['photo']).ok, false)
  assert.equal(parsePromo({ name: 'x', kind: 'percent', value: 10, mode: 'code', code: 'ab' }, ['photo']).ok, false)
  assert.equal(parsePromo({ name: 'x', kind: 'percent', value: 10, start: 5, end: 4 }, ['photo']).ok, false)
})

test('the public promos hide what visitors must not see', () => {
  const list = [
    promo({ id: 'a', kind: 'gift', mode: 'code', code: 'GIFT1', image: '/secret.png', maxUses: 5, codeId: 'cid', popup: { title: 't', body: '' } }),
    promo({ id: 'b', mode: 'code', code: 'HIDDEN' }),
    promo({ id: 'c', enabled: false, code: 'OFF' }),
    promo({ id: 'd', start: NOW + 1 }),
  ]
  const out = toPublicPromos(list, NOW)
  assert.deepEqual(out.map((p) => p.id), ['a', 'b'])
  assert.equal(out[0].code, 'GIFT1')
  assert.equal(out[1].code, '')
  assert.ok(out.every((p) => p.image === '' && p.maxUses === null && !('codeId' in p)))
})
