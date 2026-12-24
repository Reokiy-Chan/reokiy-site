// What the bot sends as DMs and what the owner's channel webhook receives: Discord embeds, built here so the bot stays dumb.
import type { Order } from './orders'
import { mainSiteOrigin, resolveShopUrl } from '../shop-url'

export type DmEmbed = {
  title: string
  description: string
  color: number
  fields?: { name: string; value: string; inline?: boolean }[]
  footer?: string
  /** animated banner the bot attaches (services/bot/assets/<banner>.gif) */
  banner?: 'welcome' | 'quote' | 'message' | 'paid' | 'preview' | 'done' | 'update'
  /** the little line above the title */
  author?: string
  button?: { label: string; url: string }
}

const PINK = 0xf0a0b8, GREEN = 0x7fe3a0, GOLD = 0xf5c35b, RED = 0xc41428, LILAC = 0xb69cff
const eur = (c: number) => `€${(c / 100).toFixed(2).replace(/\.00$/, '')}`
export const siteUrl = () => resolveShopUrl(process.env.NEXT_PUBLIC_SITE_URL || (process.env.NODE_ENV === 'production' ? 'https://reokiy.com' : 'http://localhost:3475'), process.env.COMMISSIONS_URL || process.env.NEXT_PUBLIC_COMMISSIONS_URL)
const tag = (o: Order) => `#${String(o.number).padStart(4, '0')}`
const link = (o: Order) => `${siteUrl()}?o=${encodeURIComponent(o.id)}`

/** the order's own facts, the same on every message so each one reads as a card of that order */
const facts = (o: Order, extra: { name: string; value: string; inline?: boolean }[] = []) => [
  { name: 'order', value: tag(o), inline: true },
  { name: 'total', value: o.quote && !o.totalCents ? eur(o.quote.cents) : eur(o.totalCents), inline: true },
  ...extra,
]

export function dmEmbed(o: Order, n: { title: string; body: string; dm?: string; status?: string; payment?: 'deposit' | 'rest' }): DmEmbed {
  const button = { label: 'open your order', url: link(o) }
  const footer = 'reokiy commissions · use /message to write to her anytime'
  switch (n.title) {
    case 'your quote is ready':
      return { banner: 'quote', author: 'reokiy commissions', title: `${tag(o)} · your quote is ready`, description: `she looked at your idea and her price is **${eur(o.quote?.cents ?? o.totalCents)}**.\nopen your order to accept it, or tell her what you would change.`, color: GOLD, fields: [{ name: 'quote', value: eur(o.quote?.cents ?? o.totalCents), inline: true }, { name: 'then', value: 'half up front, half after the preview', inline: true }], footer, button: { label: 'see the quote', url: link(o) } }
    case 'new message':
      return { banner: 'message', author: 'reokiy commissions', title: `${tag(o)} · she wrote to you`, description: `> ${(n.dm ?? n.body).replace(/\n/g, '\n> ').slice(0, 1800)}`, color: PINK, footer, button: { label: 'open the chat', url: link(o) } }
    case 'order cancelled':
      return { title: `${tag(o)} · order cancelled`, author: 'reokiy commissions', description: n.body, color: RED, fields: [{ name: 'order', value: tag(o), inline: true }, { name: 'status', value: 'cancelled', inline: true }], button: { label: 'view cancelled order', url: link(o) } }
    case 'payment received': {
      const which = n.payment ?? (o.payments.rest.paid ? 'rest' : 'deposit')
      const received = o.payments[which].cents
      const paid = (o.payments.deposit.paid ? o.payments.deposit.cents : 0) + (o.payments.rest.paid ? o.payments.rest.cents : 0)
      return {
        banner: 'paid', author: 'reokiy commissions', title: `${tag(o)} · payment received ♡`,
        description: which === 'rest' ? 'everything is paid. the files reach you with the delivery code when she is done.' : 'your deposit arrived, thank you! your spot is secured and she can start.',
        color: GREEN, fields: [
          { name: 'order', value: tag(o), inline: true },
          { name: which === 'deposit' ? 'deposit received' : 'final payment received', value: eur(received), inline: true },
          { name: 'paid so far', value: eur(paid), inline: true },
          { name: 'remaining balance', value: eur(Math.max(0, o.totalCents - paid)), inline: true },
          { name: 'order total', value: eur(o.totalCents), inline: true },
        ], footer, button,
      }
    }
    case 'your preview is ready':
      return { banner: 'preview', author: 'reokiy commissions', title: `${tag(o)} · your preview is ready`, description: `${n.body}. it has a watermark and is lowered on purpose.\nlook at it, then tell her if you want changes (two rounds are included).`, color: LILAC, fields: facts(o), footer, button: { label: 'see the preview', url: link(o) } }
    case 'it is yours':
      return { banner: 'done', author: 'reokiy commissions', title: `${tag(o)} · it is yours!`, description: 'your order is finished. open it to get your redeem code and the full-size files. please save them somewhere safe.', color: GREEN, fields: facts(o), footer: 'thank you for ordering ♡', button: { label: 'get your files', url: link(o) } }
    case 'order update':
      return { banner: 'update', author: 'reokiy commissions', title: `${tag(o)} · order update`, description: n.body.charAt(0).toUpperCase() + n.body.slice(1) + '.', color: PINK, fields: facts(o), footer, button }
    case 'a note from reokiy':
      return { title: 'a note from reokiy', description: n.body, color: PINK, footer: 'reokiy commissions', button: { label: 'open the shop', url: siteUrl() } }
    default:
      return { title: `${tag(o)} · ${n.title}`, description: n.dm ?? n.body, color: PINK, fields: facts(o), footer, button }
  }
}

/** sent right after an order is placed */
export function welcomeEmbed(o: Order, p: { ahead: number; estimate: number }): DmEmbed {
  const spot = p.ahead === 0 ? 'you are next in line' : `${p.ahead} ${p.ahead === 1 ? 'order' : 'orders'} ahead of you`
  const quote = o.type === 'edit' && o.quote?.state !== 'accepted'
  return {
    banner: 'welcome', author: 'reokiy commissions',
    title: `${tag(o)} · you are in ♡`,
    description: `thank you for your order! i will message you here every time something changes: her price, payments, previews and delivery.\nyou can write to her anytime with the /message command in this chat.`,
    color: PINK,
    fields: quote ? [{ name: 'next', value: 'she sends you a price first', inline: true }, { name: 'estimated turnaround', value: `${p.estimate} days after deposit`, inline: true }] : [{ name: 'your spot', value: spot, inline: true }, { name: 'about', value: p.estimate ? `${p.estimate} days` : 'she will tell you', inline: true }],
    footer: 'reokiy commissions',
    button: { label: 'open your order', url: link(o) },
  }
}

/** Owner notifications use the same card and banner system as customer DMs. */
export function ownerEmbed(kind: 'order' | 'message' | 'quote' | 'payment' | 'preview' | 'cancel', o: Order, text = ''): DmEmbed & { url: string } {
  const url = `${mainSiteOrigin(siteUrl())}/admin/commissions`
  const name = o.client?.name || 'customer'
  const card = {
    url,
    author: 'reokiy commissions',
    footer: 'reokiy commissions · manage this order in the admin panel',
    button: { label: 'open commissions admin', url },
    fields: facts(o, [{ name: 'customer', value: name, inline: true }, { name: 'type', value: o.type, inline: true }]),
  }
  const banners = { order: 'welcome', message: 'message', quote: 'quote', payment: 'paid', preview: 'preview', cancel: 'update' } as const
  const styled = { ...card, banner: banners[kind] }
  if (kind === 'order') return { ...styled, title: `new order ${tag(o)}`, description: (o.draft?.idea || 'no words, only references').slice(0, 300), color: PINK }
  if (kind === 'message') return { ...styled, title: `${name} wrote on ${tag(o)}`, description: (text || 'sent an attachment').slice(0, 500), color: LILAC }
  if (kind === 'payment' || kind === 'preview' || kind === 'cancel') return { ...styled, title: `${tag(o)} · ${kind === 'payment' ? 'payment claimed' : kind === 'preview' ? 'preview feedback' : 'order cancelled'}`, description: (text || 'check the order for details').slice(0, 500), color: kind === 'cancel' ? RED : kind === 'preview' ? LILAC : GOLD }
  return { ...styled, title: `${tag(o)}: quote ${text}`, description: `${name} ${text} the quote of ${eur(o.quote?.cents ?? 0)}`, color: text === 'accepted' ? GREEN : RED }
}
