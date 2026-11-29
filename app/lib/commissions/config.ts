import { store } from './store'
import { DEFAULT_CONFIG, CANCELLED } from './defaults'
import type { ShopConfig } from './types'

export async function getConfig(): Promise<ShopConfig> {
  const c = (await store.get<ShopConfig>('config')) ?? DEFAULT_CONFIG
  // a config saved before "cancelled" existed still gets it, last
  const withCancelled = c.statuses.some((s) => s.id === CANCELLED.id) ? c : { ...c, statuses: [...c.statuses, CANCELLED] }
  return withCancelled.promos ? withCancelled : { ...withCancelled, promos: [] }
}
export async function saveConfig(c: ShopConfig): Promise<void> {
  await store.set('config', c)
}
