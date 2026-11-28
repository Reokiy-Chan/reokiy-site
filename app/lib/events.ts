import path from 'path'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs'
import { USE_KV, getRedis } from './redis'
import { hit } from './ratelimit'
import { placeLabel, type Geo } from './geo'

export type EventKind = 'visit' | 'code' | 'raffle' | 'threat' | 'live' | 'commission'
export interface ConsoleEvent {
  id: string; ts: number; kind: EventKind
  /** Holds the literal token "{obj}" where the bold object goes. */
  text: string
  obj?: string; cc?: string; city?: string; lat?: number; lon?: number
}

const KV_KEY = 'reokiy:events'
const MAX_EVENTS = 2000
const READ_EVENTS = 500
const RETENTION_S = 7 * 86400
const MAX_AGE = 7 * 24 * 3600_000
const DATA_DIR = process.env.VERCEL ? '/tmp' : path.join(/* turbopackIgnore: true */ process.cwd(), 'data')
const FILE = path.join(/* turbopackIgnore: true */ DATA_DIR, 'events.json')

function fsRead(): ConsoleEvent[] {
  try {
    if (!existsSync(FILE)) return []
    const v = JSON.parse(readFileSync(FILE, 'utf-8'))
    return Array.isArray(v) ? v : []
  } catch { return [] }
}
function fsWrite(list: ConsoleEvent[]): void {
  try {
    if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true })
    writeFileSync(FILE, JSON.stringify(list))
  } catch {}
}

/** Strips the reserved "{obj}" token from user/geo-derived text so it cannot inject a bold slot. */
export const noTok = (s: string | undefined | null): string => (s ?? '').replace(/\{obj\}/g, '')

export async function appendEvent(e: Omit<ConsoleEvent, 'id' | 'ts'>): Promise<void> {
  try {
    const ev: ConsoleEvent = { ...e, id: crypto.randomUUID(), ts: Date.now() }
    if (ev.obj) ev.obj = noTok(ev.obj)
    if (ev.city) ev.city = noTok(ev.city)
    if (USE_KV) {
      const kv = await getRedis()
      const p = kv.pipeline()
      p.lpush(KV_KEY, JSON.stringify(ev))
      p.ltrim(KV_KEY, 0, MAX_EVENTS - 1)
      p.expire(KV_KEY, RETENTION_S)
      await p.exec()
      return
    }
    fsWrite([ev, ...fsRead()].slice(0, MAX_EVENTS))
  } catch {}
}

/** Newest first. `sinceMs` is an epoch-ms lower bound (inclusive). Events older than 7 days are dropped. */
export async function listEvents(opts: { sinceMs?: number; kind?: EventKind; limit?: number } = {}): Promise<ConsoleEvent[]> {
  let list: ConsoleEvent[]
  if (USE_KV) {
    const kv = await getRedis()
    const raw = await kv.lrange<ConsoleEvent | string>(KV_KEY, 0, READ_EVENTS - 1)
    list = raw.map(r => (typeof r === 'string' ? JSON.parse(r) : r) as ConsoleEvent)
  } else {
    list = fsRead()
  }
  const floor = Math.max(Date.now() - MAX_AGE, opts.sinceMs ?? 0)
  list = list.filter(e => e.ts >= floor && (!opts.kind || e.kind === opts.kind))
  list.sort((a, b) => b.ts - a.ts)
  return opts.limit ? list.slice(0, opts.limit) : list
}

/** Emits a threat event at most once per 10 min per ipKey. */
export async function recordThreat(ipKey: string, label: string, geo: Geo): Promise<void> {
  try {
    if ((await hit(`thr:${ipKey}`, 600)) !== 1) return
    const place = placeLabel(geo)
    await appendEvent({
      kind: 'threat',
      text: `{obj}${place ? ` · ${noTok(place)}` : ''}`,
      obj: label, cc: geo.cc, city: geo.city, lat: geo.lat, lon: geo.lon,
    })
  } catch {}
}
