import type { LinkKind } from './links'

export type Opt = { id: string; label: string; sub?: string; color?: string; priceCents?: number }
export type Field = {
  id: string
  kind: 'text' | 'choice' | 'multi' | 'number' | 'date' | 'link' | 'links' | 'file' | 'checkbox'
  label: string
  hint?: string
  required?: boolean
  options?: Opt[]
  look?: 'seg' | 'tall' | 'ratio' | 'cast' | 'grid2' | 'slots'
  accept?: LinkKind[]
  number?: { unit: string; included: number; step: number; max: number; eachCents: number }
  boothPriced?: boolean
  showIf?: { id: string; is: string }
  priceCents?: number
}
export type Step = { id: string; title: string; fields: Field[] }
export type TypeConfig = {
  key: 'photo' | 'edit' | 'video' | string
  name: string
  pricing: 'fixed' | 'quote'
  baseCents: number
  time: string
  steps: Step[]
  extras: { id: string; label: string; priceCents: number; skipLine?: boolean; /** the picker groups by this (e.g. sfw / nsfw) */ group?: string; /** small print shown under the name */ note?: string }[]
  roundCents: number
  rights: { usage: boolean; license: boolean }
}
export type Status = {
  id: string
  label: string
  client: string
  act: 'kick' | 'stamp' | 'mail' | 'push' | 'curtain' | 'throw' | null
  active: boolean
  finished: boolean
}
/** A special promotion. percent and fixed take money off a commission (automatically, or with a code); gift is a code for a free image; welcome is only the popup. */
export type Promo = {
  id: string
  name: string
  enabled: boolean
  kind: 'percent' | 'fixed' | 'gift' | 'welcome'
  /** percent: 1 to 100. fixed: cents. gift and welcome: 0 */
  value: number
  /** auto: applied to the price while it runs. code: needs the code. (gift is always a code, welcome has none) */
  mode: 'auto' | 'code'
  /** commission types it covers; empty is all of them */
  types: string[]
  start: number | null
  end: number | null
  /** the code for mode code and for gift; it lives in the codes system, which counts the uses */
  code: string
  codeId?: string
  /** gift: the image the code gives */
  image: string
  /** uses of the code, null is unlimited */
  maxUses: number | null
  /** shown to visitors when it is running; {code} in the text becomes the code */
  popup: { title: string; body: string } | null
}
/** a finished commission shown on the shop page (model: one of the 3d figures, or '') */
export type Collab = { name: string; for: string; kind: string; days: number; about: string; model: string; photos: string[]; shown: boolean }
/** what a client said (when: yyyy-mm-dd or '') */
export type Review = { who: string; what: string; when: string; text: string; hearts: number; shown: boolean }
export type ShopConfig = {
  contentVersion?: number
  collabs?: Collab[]
  reviews?: Review[]
  promos?: Promo[]
  types: TypeConfig[]
  statuses: Status[]
  usage: Opt[]
  gallery: Opt[]
  licenses: { id: string; label: string; sub: string }[]
  capacity: { max: number; perClient: number; autoClose: boolean; open: boolean; estimate: 'auto' | Record<string, number> }
  payMethods: { name: string; link: string; note: string }[]
  jpyToEur: number
  faq: { q: string; a: string; keys: string[] }[]
  tos: string
  license: string
}
export type Draft = {
  type: string | null
  idea: string
  values: Record<string, unknown>
  refs: string[]
  extras: string[]
  date: string
  rights: { usage: string; gallery: string; credit: string; gift: boolean; giftTo: string }
  code?: string
  adult: boolean
  terms: boolean
}
export type Line = { label: string; cents: number; flag?: 'priceUnknown' }
