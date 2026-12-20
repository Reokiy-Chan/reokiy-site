import { store } from './store'

export type BoothItem = { id: string; name: string; shop: string; priceJpy: number | null; img: string | null }
type Fetcher = typeof fetch
const DAY = 24 * 3600 * 1000

/** yen to whole euros, rounded up, in cents */
export const toEurCents = (jpy: number, rate: number): number => Math.ceil(jpy * rate) * 100

const str = (v: unknown) => (typeof v === 'string' ? v : '')

/** reads booth's public item json, cached for 24 h. null when it can not be read */
export async function boothItem(id: string, fetcher: Fetcher = fetch, timeoutMs = 4000): Promise<BoothItem | null> {
  if (!/^\d{1,12}$/.test(id)) return null
  const hit = await store.hget<{ at: number; item: BoothItem | null }>('booth', id)
  // a miss is remembered too (10 min), so a wrong id does not cost a booth round trip every time it is asked
  if (hit && Date.now() - hit.at < (hit.item ? DAY : 10 * 60_000)) return hit.item
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const ctl = new AbortController()
    const res = await Promise.race([
      fetcher(`https://booth.pm/ja/items/${id}.json`, { signal: ctl.signal, headers: { accept: 'application/json' } }),
      new Promise<null>((r) => { timer = setTimeout(() => { ctl.abort(); r(null) }, timeoutMs) }),
    ])
    if (!res) return hit?.item ?? null // booth too slow: an old copy is better than nothing
    if (!res.ok) { if (res.status === 404) await store.hset('booth', id, { at: Date.now(), item: null }); return hit?.item ?? null }
    const j = (await res.json()) as Record<string, unknown>
    const prices = (Array.isArray(j.variations) ? j.variations : []).map((v) => (v as { price?: unknown })?.price).filter((p): p is number => typeof p === 'number' && Number.isFinite(p))
    const priceJpy = prices.length ? Math.min(...prices) : typeof j.price === 'number' && Number.isFinite(j.price) ? j.price : null
    const img = Array.isArray(j.images) ? (j.images[0] as { original?: unknown; resized?: unknown } | undefined) : undefined
    const item: BoothItem = {
      id,
      name: str(j.name),
      shop: str((j.shop as { name?: unknown } | undefined)?.name),
      priceJpy,
      img: str(img?.original) || str(img?.resized) || null,
    }
    if (!item.name) return null
    await store.hset('booth', id, { at: Date.now(), item })
    return item
  } catch {
    return hit?.item ?? null
  } finally {
    clearTimeout(timer)
  }
}
