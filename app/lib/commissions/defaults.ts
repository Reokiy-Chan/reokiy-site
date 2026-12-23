import type { Field, Opt, ShopConfig, Status, Step, TypeConfig } from './types'
import { COMMISSION_CONTENT_VERSION, COMMISSION_FAQ, COMMISSION_MODEL_LICENSE, COMMISSION_TERMS } from './policy'
import { AVATAR_PUBLIC_DAYS } from './deadlines'

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const opt = (label: string, extra: Partial<Opt> = {}): Opt => ({ id: slug(label), label, ...extra })

const FORMATS = ['16:9', '9:16', '4:5', '1:1'].map((f) => opt(f))
const CAST: [string, string][] = [['reokiy', '#f0a0b8'], ['airi', '#f2c879'], ['mira', '#c9a7e8'], ['noa', '#f5a37a'], ['yuki', '#9fc6ef'], ['rin', '#e48aa0'], ['hana', '#f7b6d2']]
const SLOTS = ['fri 20:00', 'sat 15:00', 'sat 21:00', 'sun 18:00'].map((s) => opt(s))
const MODEL_OPTS: [string, number][] = [['toggles / outfit swap', 1500], ['physbones tuning', 1000], ['face tracking', 2500]]
const LICENSES = [
  { id: 'personal', label: 'personal', sub: 'private use with friends' },
  { id: 'commercial', label: 'commercial', sub: 'public content, including monetized content' },
]

const shoot = (unit: string, included: number, step: number, max: number, eachCents: number): Step => ({
  id: 'shoot',
  title: 'the shoot',
  fields: [
    { id: 'qty', kind: 'number', label: `how many ${unit}`, number: { unit, included, step, max, eachCents } },
    { id: 'format', kind: 'multi', label: 'format', look: 'ratio', options: FORMATS },
    { id: 'cast', kind: 'multi', label: "who's in it", look: 'cast', options: CAST.map(([n, color]) => opt(n, { color })) },
    { id: 'avatar', kind: 'link', label: 'and you?', hint: 'paste your vrchat avatar link', accept: ['avatar'] },
    { id: 'where', kind: 'choice', label: 'where', look: 'seg', options: ['let her choose', 'one of hers', 'yours'].map((w) => opt(w)) },
    { id: 'worldUrl', kind: 'link', label: 'your world', hint: 'vrchat world link', accept: ['world'], showIf: { id: 'where', is: 'yours' } },
    { id: 'session', kind: 'choice', label: 'live session', hint: 'optional', look: 'slots', options: SLOTS },
  ],
})
const extras = (skip: number, a: [string, number], b: [string, number]) => [
  { id: 'skip-the-line', label: 'skip the line', priceCents: skip, skipLine: true },
  { id: slug(a[0]), label: a[0], priceCents: a[1] },
  { id: slug(b[0]), label: b[0], priceCents: b[1] },
]

/** avatar complements (what the client can add to a custom avatar): [name, price in cents, note]. 0 = free. */
const AVATAR_SFW: [string, number, string?][] = [
  ['Marshmallow', 200, 'boobs physics'],
  ['Nadesystem', 200, 'headpat sounds'],
  ['PuruPuruPudding', 300, 'belly, thighs and ass physics'],
  ['RealkissSystem', 300, 'mouth and right index finger'],
  ['Nameplate', 100],
  ['Custom icons', 1500],
  ['Dynamic face expression', 1000, 'depends on the model'],
  ['Physbone hair tuning', 300, 'your hair slides down your back if you bend over'],
  ['Gogo loco', 200],
  ['PCSS lighting', 500],
  ['Skin shading', 200],
]
const AVATAR_NSFW: [string, number, string?][] = [
  ['PCS', 500, 'sex sounds'],
  ['Vibrators', 400],
  ['SPS', 0, 'free'],
  ['Wholesome lollipop', 1000],
]
const avatarExtras = (skip: number) => [
  { id: 'skip-the-line', label: 'skip the line', priceCents: skip, skipLine: true },
  ...AVATAR_SFW.map(([n, c, note]) => ({ id: slug(n), label: n, priceCents: c, group: 'sfw', ...(note ? { note } : {}) })),
  ...AVATAR_NSFW.map(([n, c, note]) => ({ id: slug(n), label: n, priceCents: c, group: 'nsfw', ...(note ? { note } : {}) })),
]

const model: Field[] = [
  { id: 'base', kind: 'link', label: 'base model', hint: 'booth link', required: true, accept: ['booth'] },
  { id: 'opts', kind: 'multi', label: 'options', look: 'grid2', options: MODEL_OPTS.map(([n, c]) => opt(n, { priceCents: c })) },
  { id: 'assets', kind: 'links', label: 'assets', hint: 'booth only', accept: ['booth'], boothPriced: true },
  { id: 'files', kind: 'link', label: 'your files', hint: 'drive or mega link to the unitypackage', accept: ['drive', 'mega'] },
  { id: 'license', kind: 'choice', label: 'license', required: true, look: 'tall', options: LICENSES.map((l) => opt(l.label, { sub: l.sub })) },
]

const types: TypeConfig[] = [
  { key: 'photo', name: 'photo set', pricing: 'fixed', baseCents: 2500, time: 'about a week', steps: [shoot('photos', 5, 1, 20, 300)], extras: extras(1500, ['second outfit', 800], ['raw files', 600]), roundCents: 800, rights: { usage: true, license: false } },
  { key: 'edit', name: 'custom avatar', pricing: 'quote', baseCents: 4000, time: `about ${AVATAR_PUBLIC_DAYS} days`, steps: [{ id: 'model', title: 'the model', fields: model }], extras: avatarExtras(1500), roundCents: 800, rights: { usage: false, license: true } },
  { key: 'video', name: 'custom video', pricing: 'fixed', baseCents: 6000, time: '2 to 3 weeks', steps: [shoot('seconds', 15, 15, 60, 1500)], extras: extras(2500, ['a second cut', 1000], ['project files', 1200]), roundCents: 800, rights: { usage: true, license: false } },
]

const STATUSES: [string, Status['act'], string][] = [
  ['new', null, 'got it, she will look at it soon'],
  ['in line', 'kick', 'you are in line'],
  ['deposit paid', 'stamp', 'deposit received, thank you'],
  ['in work', 'push', 'she is working on it'],
  ['preview', 'curtain', 'your preview is ready'],
  ['delivered', 'throw', 'it is yours'],
]
/** terminal: an order the owner (or the client, before the deposit) cancels. Not active, so it frees its slot */
export const CANCELLED: Status = { id: 'cancelled', label: 'cancelled', client: 'this order was cancelled', act: null, active: false, finished: false }
const priced = (rows: [string, number][]): Opt[] => rows.map(([n, c]) => opt(n, { priceCents: c }))

export const DEFAULT_CONFIG: ShopConfig = {
  contentVersion: COMMISSION_CONTENT_VERSION,
  types,
  statuses: [...STATUSES.map(([label, act, client]) => ({ id: slug(label), label, client, act, active: label !== 'delivered', finished: label === 'delivered' })), CANCELLED],
  usage: priced([['personal', 0], ['socials', 0], ['commercial', 2000]]),
  gallery: priced([['yes', 0], ['after 30 days', 0], ['never', 1000]]),
  licenses: LICENSES,
  capacity: { max: 5, perClient: 2, autoClose: true, open: true, estimate: 'auto' },
  payMethods: [],
  jpyToEur: 0.0062,
  faq: COMMISSION_FAQ,
  tos: COMMISSION_TERMS,
  license: COMMISSION_MODEL_LICENSE,
}
