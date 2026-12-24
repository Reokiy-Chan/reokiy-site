import { store } from './store'
import { DEFAULT_CONFIG, CANCELLED } from './defaults'
import { COMMISSION_CONTENT_VERSION } from './policy'
import type { ShopConfig } from './types'

export async function getConfig(): Promise<ShopConfig> {
  const saved = (await store.get<ShopConfig>('config')) ?? DEFAULT_CONFIG
  // Populate the editable text fields for existing shops that still have the original placeholders.
  const content = saved.contentVersion === COMMISSION_CONTENT_VERSION ? saved : {
    ...saved,
    contentVersion: COMMISSION_CONTENT_VERSION,
    gallery: saved.gallery.map((option) => option.id === 'never' && option.priceCents === 1000 ? { ...option, priceCents: 500 } : option),
    tos: !saved.tos?.trim() || saved.tos.trim() === '50% up front, no reselling, credit her.' ? DEFAULT_CONFIG.tos : saved.tos,
    license: saved.license?.trim() ? saved.license : DEFAULT_CONFIG.license,
    faq: saved.faq?.length ? saved.faq : DEFAULT_CONFIG.faq,
  }
  // the list of extras is code (new ones appear, retired ones go); a saved config only keeps the prices the owner set on the ones that remain
  const c: ShopConfig = { ...content, licenses: DEFAULT_CONFIG.licenses, types: content.types.map((t) => {
    const d = DEFAULT_CONFIG.types.find((x) => x.key === t.key)
    if (!d) return t
    return {
      ...t,
      ...(t.key === 'edit' ? { name: d.name, time: d.time } : {}),
      steps: t.steps.map((st) => ({ ...st, fields: st.fields.map((f) => {
        const df = d.steps.flatMap((x) => x.fields).find((x) => x.id === f.id)
        if (f.id === 'license' && t.key === 'edit' && df) return { ...df, options: df.options?.map((o) => ({ ...o, priceCents: f.options?.find((x) => x.id === o.id)?.priceCents ?? o.priceCents })) }
        return df?.options && f.options ? { ...f, options: f.options.filter((o) => df.options!.some((x) => x.id === o.id)) } : f
      }) })),
      extras: d.extras.map((e) => { const o = t.extras.find((x) => x.id === e.id); return o ? { ...e, priceCents: o.priceCents } : e }),
    }
  }) }
  // a config saved before "cancelled" existed still gets it, last
  const withCancelled = c.statuses.some((s) => s.id === CANCELLED.id) ? c : { ...c, statuses: [...c.statuses, CANCELLED] }
  return withCancelled.promos ? withCancelled : { ...withCancelled, promos: [] }
}
export async function saveConfig(c: ShopConfig): Promise<void> {
  await store.set('config', c)
}
