import { store } from './store'
import { DEFAULT_CONFIG } from './defaults'
import type { ShopConfig } from './types'

export async function getConfig(): Promise<ShopConfig> {
  return (await store.get<ShopConfig>('config')) ?? DEFAULT_CONFIG
}
export async function saveConfig(c: ShopConfig): Promise<void> {
  await store.set('config', c)
}
