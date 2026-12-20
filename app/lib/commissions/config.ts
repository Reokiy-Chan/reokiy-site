import { store } from './store'
import { DEFAULT_CONFIG, CANCELLED } from './defaults'
import type { ShopConfig } from './types'

export async function getConfig(): Promise<ShopConfig> {
  const saved = (await store.get<ShopConfig>('config')) ?? DEFAULT_CONFIG
  // the list of extras is code (new ones appear, retired ones go); a saved config only keeps the prices the owner set on the ones that remain
  const c: ShopConfig = { ...saved, types: saved.types.map((t) => { const d = DEFAULT_CONFIG.types.find((x) => x.key === t.key); return d ? { ...t, ...(t.key === 'edit' ? { name: d.name } : {}), steps: t.steps.map((st) => ({ ...st, fields: st.fields.map((f) => { const df = d.steps.flatMap((x) => x.fields).find((x) => x.id === f.id); return df?.options && f.options ? { ...f, options: f.options.filter((o) => df.options!.some((x) => x.id === o.id)) } : f }) })), extras: d.extras.map((e) => { const o = t.extras.find((x) => x.id === e.id); return o ? { ...e, priceCents: o.priceCents } : e }) } : t }) }
  // a config saved before "cancelled" existed still gets it, last
  const withCancelled = c.statuses.some((s) => s.id === CANCELLED.id) ? c : { ...c, statuses: [...c.statuses, CANCELLED] }
  return withCancelled.promos ? withCancelled : { ...withCancelled, promos: [] }
}
export async function saveConfig(c: ShopConfig): Promise<void> {
  await store.set('config', c)
}
