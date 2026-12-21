// What search engines and link previews are told: the two hosts, the shared descriptions and the JSON-LD. Only facts that are on the pages.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://reokiy.com').replace(/\/$/, '')
export const SHOP_URL = (process.env.NEXT_PUBLIC_COMMISSIONS_URL ?? 'https://commissions.reokiy.com').replace(/\/$/, '')

export const SITE_TITLE = 'reokiy • VRChat content creator'
export const SITE_DESCRIPTION = 'reokiy, VRChat content creator and avatar maker: the elf family, collabs, commissions, raffles, music and links. 18+ only.'
export const SHOP_TITLE = 'reokiy • commissions'
export const SHOP_DESCRIPTION = 'custom avatars built from a base, photo sets and videos by reokiy.'

export const OG_IMAGE = { url: '/images/logo.png', width: 512, height: 512, alt: 'reokiy' }

/** adult label for SafeSearch (developers.google.com/search/docs/specialty/explicit/guidelines) */
export const ADULT = { rating: 'adult' }

export const THEME_COLORS = [
  { media: '(prefers-color-scheme: dark)', color: '#12030c' },
  { media: '(prefers-color-scheme: light)', color: '#fef0f4' },
]

/** for a <script type="application/ld+json">: "<" is escaped so no value can close the tag */
export const jsonLd = (data: object) => ({ __html: JSON.stringify(data).replace(/</g, '\\u003c') })
