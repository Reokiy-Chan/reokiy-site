import path from 'path'
import { randomUUID } from 'crypto'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs'
import { USE_KV, getRedis } from '../redis'

const PREFIX = 'reokiy:commissions:'
const DATA_DIR = process.env.COMMISSIONS_DATA_DIR
  ?? (process.env.VERCEL ? '/tmp/commissions' : path.join(/* turbopackIgnore: true */ process.cwd(), 'data', 'commissions'))

const file = (key: string) => path.join(/* turbopackIgnore: true */ DATA_DIR, `${key.replace(/[^\w.-]/g, '_')}.json`)
function fsRead(key: string): unknown {
  try { return existsSync(file(key)) ? JSON.parse(readFileSync(file(key), 'utf-8')) : null } catch { return null }
}
function fsWrite(key: string, v: unknown): void {
  try {
    if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true })
    writeFileSync(file(key), JSON.stringify(v, null, 2))
  } catch {}
}
function parse<T>(v: unknown): T | null {
  if (v === null || v === undefined) return null
  if (typeof v === 'string') { try { return JSON.parse(v) as T } catch { return null } }
  return v as T
}

const RELEASE = "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end"
const locks = new Map<string, number>()
// file mode is single-process: a promise chain keeps each read-modify-write atomic
let chain: Promise<unknown> = Promise.resolve()
const serial = <T>(f: () => T): Promise<T> => {
  const r = chain.then(f)
  chain = r.catch(() => {})
  return r
}
const hash = (key: string) => (fsRead(key) as Record<string, unknown> | null) ?? {}

export const store = {
  async hget<T>(key: string, field: string): Promise<T | null> {
    if (USE_KV) return parse<T>(await (await getRedis()).hget(PREFIX + key, field))
    return (hash(key)[field] as T | undefined) ?? null
  },
  async hset(key: string, field: string, value: unknown): Promise<void> {
    if (USE_KV) { await (await getRedis()).hset(PREFIX + key, { [field]: JSON.stringify(value) }); return }
    await serial(() => { const h = hash(key); h[field] = value; fsWrite(key, h) })
  },
  async hdel(key: string, field: string): Promise<void> {
    if (USE_KV) { await (await getRedis()).hdel(PREFIX + key, field); return }
    await serial(() => { const h = hash(key); delete h[field]; fsWrite(key, h) })
  },
  async hgetall<T>(key: string): Promise<Record<string, T>> {
    if (USE_KV) {
      const raw = (await (await getRedis()).hgetall(PREFIX + key)) ?? {}
      const out: Record<string, T> = {}
      for (const [k, v] of Object.entries(raw)) { const p = parse<T>(v); if (p !== null) out[k] = p }
      return out
    }
    return hash(key) as Record<string, T>
  },
  async get<T>(key: string): Promise<T | null> {
    if (USE_KV) return parse<T>(await (await getRedis()).get(PREFIX + key))
    return fsRead(key) as T | null
  },
  async set(key: string, value: unknown): Promise<void> {
    if (USE_KV) { await (await getRedis()).set(PREFIX + key, JSON.stringify(value)); return }
    await serial(() => fsWrite(key, value))
  },
  /** appends to a list (the bot's DM queue); nothing reads it back here */
  async rpush(key: string, value: unknown): Promise<void> {
    if (USE_KV) { await (await getRedis()).rpush(PREFIX + key, JSON.stringify(value)); return }
    await serial(() => { const l = fsRead(key); fsWrite(key, [...(Array.isArray(l) ? l : []), value]) })
  },
  /** Commit the cancellation and its customer DM together. A retried transaction sees the cancelled order. */
  async recordCancellation(id: string, order: unknown, dm: unknown): Promise<boolean> {
    if (USE_KV) {
      const script = "local raw = redis.call('hget', KEYS[1], ARGV[1]); if not raw or cjson.decode(raw).status == 'cancelled' then return 0 end; redis.call('hset', KEYS[1], ARGV[1], ARGV[2]); redis.call('rpush', KEYS[2], ARGV[3]); return 1"
      return !!(await (await getRedis()).eval(script, [PREFIX + 'orders', PREFIX + 'dmq'], [id, JSON.stringify(order), JSON.stringify(dm)]))
    }
    return serial(() => {
      const orders = hash('orders')
      const current = orders[id] as { status?: string } | undefined
      if (!current || current.status === 'cancelled') return false
      const queue = fsRead('dmq')
      orders[id] = order
      fsWrite('orders', orders)
      fsWrite('dmq', [...(Array.isArray(queue) ? queue : []), dm])
      return true
    })
  },
  /** takes up to n items off the front of a list (the bot's DM queue) */
  async lpop<T>(key: string, n: number): Promise<T[]> {
    if (USE_KV) {
      const raw = await (await getRedis()).lpop<unknown>(PREFIX + key, n)
      return (Array.isArray(raw) ? raw : raw == null ? [] : [raw]).flatMap((v) => { const p = parse<T>(v); return p === null ? [] : [p] })
    }
    return serial(() => { const l = fsRead(key); const all = Array.isArray(l) ? l : []; fsWrite(key, all.slice(n)); return all.slice(0, n) as T[] })
  },
  async llen(key: string): Promise<number> {
    if (USE_KV) return (await getRedis()).llen(PREFIX + key)
    const l = fsRead(key); return Array.isArray(l) ? l.length : 0
  },
  async incr(key: string): Promise<number> {
    if (USE_KV) return (await getRedis()).incr(PREFIX + key)
    return serial(() => { const n = (Number(fsRead(key)) || 0) + 1; fsWrite(key, n); return n })
  },
  /** returns a release function, or null when the lock is held */
  async lock(name: string, ttlSec: number): Promise<(() => Promise<void>) | null> {
    if (USE_KV) {
      const kv = await getRedis()
      const k = `${PREFIX}lock:${name}`
      const token = randomUUID()
      const ok = await kv.set(k, token, { nx: true, ex: ttlSec })
      return ok ? async () => { await kv.eval(RELEASE, [k], [token]) } : null
    }
    const now = Date.now()
    if ((locks.get(name) ?? 0) > now) return null
    const until = now + ttlSec * 1000
    locks.set(name, until)
    setTimeout(() => { if (locks.get(name) === until) locks.delete(name) }, ttlSec * 1000).unref()
    return async () => { if (locks.get(name) === until) locks.delete(name) }
  },
}
