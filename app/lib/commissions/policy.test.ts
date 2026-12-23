import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

for (const k of ['KV_REST_API_URL', 'KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN']) process.env[k] = ''
process.env.COMMISSIONS_DATA_DIR = mkdtempSync(path.join(tmpdir(), 'comm-policy-'))

test('existing settings receive editable policy defaults and retired licenses disappear', async () => {
  const { getConfig, saveConfig } = await import('./config')
  const { DEFAULT_CONFIG } = await import('./defaults')
  const { store } = await import('./store')
  const { COMMISSION_TERMS, COMMISSION_MODEL_LICENSE, COMMISSION_FAQ } = await import('./policy')
  const previous = structuredClone(DEFAULT_CONFIG)
  delete previous.contentVersion
  previous.tos = '50% up front, no reselling, credit her.'
  previous.license = ''
  previous.faq = []
  const avatar = previous.types.find((t) => t.key === 'edit')!
  avatar.time = 'about 5 days'
  const license = avatar.steps.flatMap((s) => s.fields).find((f) => f.id === 'license')!
  license.options!.push({ id: 'creator', label: 'creator' })
  await store.set('config', previous)

  const config = await getConfig()
  assert.equal(config.tos, COMMISSION_TERMS)
  assert.equal(config.license, COMMISSION_MODEL_LICENSE)
  assert.deepEqual(config.faq, COMMISSION_FAQ)
  const currentAvatar = config.types.find((t) => t.key === 'edit')!
  assert.equal(currentAvatar.time, 'about 10 days')
  assert.deepEqual(config.licenses.map((l) => l.id), ['personal', 'commercial'])
  assert.deepEqual(currentAvatar.steps.flatMap((s) => s.fields).find((f) => f.id === 'license')?.options?.map((o) => o.id), ['personal', 'commercial'])

  await saveConfig({ ...config, tos: 'Owner-edited terms', license: '', faq: [] })
  const edited = await getConfig()
  assert.equal(edited.tos, 'Owner-edited terms')
  assert.equal(edited.license, '')
  assert.deepEqual(edited.faq, [])
})

test('avatar deadlines count from deposit confirmation and reveal only the customer estimate in the order view', async () => {
  const { avatarDeadlines } = await import('./deadlines')
  const { estimateDays } = await import('./queue')
  const { DEFAULT_CONFIG } = await import('./defaults')
  const { orderView } = await import('./orders')
  const paidAt = Date.UTC(2026, 11, 23)
  assert.deepEqual(avatarDeadlines({ type: 'edit', payments: { deposit: { paid: true, paidAt } } }), { internal: Date.UTC(2026, 11, 30), customer: Date.UTC(2027, 0, 2) })
  assert.equal(avatarDeadlines({ type: 'edit', payments: { deposit: { paid: false, paidAt } } }), null)
  assert.equal(avatarDeadlines({ type: 'photo', payments: { deposit: { paid: true, paidAt } } }), null)
  assert.equal(estimateDays(DEFAULT_CONFIG, [], 'edit', 3), 10)
  const order = { id: 'deadline-test', type: 'edit', payments: { deposit: { paid: true, paidAt } } } as import('./queue').Order
  const view = await orderView(DEFAULT_CONFIG, order)
  assert.equal(view.customerDeadline, Date.UTC(2027, 0, 2))
  assert.equal('internal' in view, false)
})
