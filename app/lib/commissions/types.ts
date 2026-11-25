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
  extras: { id: string; label: string; priceCents: number; skipLine?: boolean }[]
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
export type ShopConfig = {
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
