import { USE_KV, getRedis } from './redis'

// Fixed-window failure counters. Redis when available (shared across instances), memory otherwise.
const mem = new Map<string, { n: number; until: number }>()

/** Current count for `key` (0 when the window expired). */
export async function getCount(key: string): Promise<number> {
  if (USE_KV) return Number(await (await getRedis()).get(`rl:${key}`)) || 0
  const e = mem.get(key)
  return e && e.until > Date.now() ? e.n : 0
}

/** Adds one hit; the window starts on the first hit and lasts `windowSec`. */
export async function hit(key: string, windowSec: number): Promise<number> {
  if (USE_KV) {
    const kv = await getRedis()
    const n = await kv.incr(`rl:${key}`)
    if (n === 1) await kv.expire(`rl:${key}`, windowSec)
    return n
  }
  const now = Date.now()
  const e = mem.get(key)
  const next = e && e.until > now ? { n: e.n + 1, until: e.until } : { n: 1, until: now + windowSec * 1000 }
  mem.set(key, next)
  if (mem.size > 5000) for (const [k, v] of mem) if (v.until <= now) mem.delete(k)
  return next.n
}

export async function clear(key: string): Promise<void> {
  if (USE_KV) await (await getRedis()).del(`rl:${key}`)
  else mem.delete(key)
}
