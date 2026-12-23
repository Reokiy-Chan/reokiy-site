import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveShopUrl, mainSiteOrigin } from './shop-url'
import { dmEmbed, ownerEmbed } from './commissions/embeds'
import type { Order } from './commissions/orders'

test('shop URLs use the active site unless a dedicated shop is configured', () => {
  assert.equal(resolveShopUrl('https://reokiy.s7lver.xyz'), 'https://reokiy.s7lver.xyz/c')
  assert.equal(resolveShopUrl('https://reokiy-site.vercel.app'), 'https://reokiy-site.vercel.app/c')
  assert.equal(resolveShopUrl('http://localhost:3475'), 'http://localhost:3475/c')
  assert.equal(resolveShopUrl('https://commissions.reokiy.com'), 'https://commissions.reokiy.com')
  assert.equal(resolveShopUrl('https://reokiy.s7lver.xyz', 'https://commissions.reokiy.com'), 'https://commissions.reokiy.com')
  assert.equal(resolveShopUrl('https://reokiy.s7lver.xyz', 'https://reokiy.s7lver.xyz/c/'), 'https://reokiy.s7lver.xyz/c')
  assert.equal(resolveShopUrl('https://reokiy.s7lver.xyz', 'invalid'), 'https://reokiy.s7lver.xyz/c')
  assert.equal(mainSiteOrigin('https://reokiy.s7lver.xyz/c'), 'https://reokiy.s7lver.xyz')
  assert.equal(mainSiteOrigin('https://commissions.reokiy.com'), 'https://reokiy.com')
})

test('Discord order and admin links use the configured live site', () => {
  const previous = process.env.COMMISSIONS_URL
  process.env.COMMISSIONS_URL = 'https://reokiy.s7lver.xyz/c'
  try {
    const order = { id: '43', number: 43, client: { name: 'client' }, type: 'photo', totalCents: 2500 } as Order
    assert.equal(dmEmbed(order, { title: 'example', body: 'text' }).button?.url, 'https://reokiy.s7lver.xyz/c?o=43')
    assert.equal(ownerEmbed('message', order, 'text').url, 'https://reokiy.s7lver.xyz/admin/commissions')
  } finally {
    if (previous === undefined) delete process.env.COMMISSIONS_URL
    else process.env.COMMISSIONS_URL = previous
  }
})
