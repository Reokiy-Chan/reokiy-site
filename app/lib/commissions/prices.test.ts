import test from 'node:test'
import assert from 'node:assert'
import { DEFAULT_CONFIG as cfg } from './defaults'
import { applyFieldPrices, applyOptionPrices } from './prices'

const photo = cfg.types.find((t) => t.key === 'photo')!
const edit = cfg.types.find((t) => t.key === 'edit')!

test('a per-unit price and an option price update, the rest stays', () => {
  const r = applyFieldPrices(photo, [{ id: 'qty', eachCents: 450 }])
  assert.ok(r.ok)
  assert.equal(r.value[0].fields.find((f) => f.id === 'qty')!.number!.eachCents, 450)
  assert.equal(r.value[0].fields.find((f) => f.id === 'qty')!.number!.max, 20)
  const o = applyFieldPrices(edit, [{ id: 'opts', options: [{ id: 'physbones-tuning', priceCents: 2200 }] }])
  assert.ok(o.ok)
  const opts = o.value[0].fields.find((f) => f.id === 'opts')!.options!
  assert.equal(opts.find((x) => x.id === 'physbones-tuning')!.priceCents, 2200)
  assert.equal(opts.find((x) => x.id === 'face-tracking')!.priceCents, 2500)
})

test('bad prices are rejected whole, unknown ids are ignored', () => {
  for (const bad of [-1, 1.5, '300', null, 1e9]) assert.equal(applyFieldPrices(photo, [{ id: 'qty', eachCents: bad }]).ok, false)
  assert.equal(applyOptionPrices(cfg.usage, [{ id: 'socials', priceCents: -5 }]).ok, false)
  const r = applyOptionPrices(cfg.usage, [{ id: 'nope', priceCents: 100 }])
  assert.ok(r.ok)
  assert.deepEqual(r.value, cfg.usage)
})
