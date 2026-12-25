import path from 'path'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs'
import { USE_KV, getRedis } from './redis'
import type { ActivityDay } from './activity-comparison'
import { readVisits } from './data'
import type { Geo } from './geo'
import { SECTIONS, type Section } from './sections'

// SECTIONS lives in an import-free file so client code can use it without pulling in redis/fs.
export { SECTIONS, type Section }

export type Source = 'x' | 'discord' | 'fansly' | 'bluesky' | 'google' | 'direct' | 'other'

export interface DayAgg {
  date: string; visits: number; sessions: number; people: number; codes: number; raffleEntries: number; newVisitors: number
  countries: Record<string, number>; cities: Record<string, number>; newCities: Record<string, number>
  sources: Record<string, number>; sections: Record<string, number>; partial?: boolean
}

// ─── Pure helpers ─────────────────────────────────────────────────────────────

const DAY_FMT = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' })

/** Europe/Madrid YYYY-MM-DD. */
export function dayKey(d: Date | number = new Date()): string {
  return DAY_FMT.format(d)
}

export function classifySource(referrer: string, ownHost?: string): Source {
  const ref = (referrer ?? '').trim()
  if (!ref) return 'direct'
  let host = ''
  try { host = new URL(ref).hostname.toLowerCase() } catch { return 'other' }
  host = host.replace(/^www\./, '')
  if (ownHost && host === ownHost.toLowerCase().replace(/^www\./, '').replace(/:\d+$/, '')) return 'direct'
  const is = (d: string) => host === d || host.endsWith('.' + d)
  if (is('x.com') || is('twitter.com') || is('t.co')) return 'x'
  if (is('discord.com') || is('discord.gg')) return 'discord'
  if (is('fansly.com')) return 'fansly'
  if (is('bsky.app')) return 'bluesky'
  if (/(^|\.)google\.[a-z.]+$/.test(host)) return 'google'
  return 'other'
}

export function cityKey(g: Geo): string | null {
  if (!g.cc || !g.city || g.lat == null || g.lon == null) return null
  return `${g.cc}|${g.city.replace(/\|/g, '/')}|${g.lat.toFixed(2)}|${g.lon.toFixed(2)}`
}

export function parseCityKey(k: string): { cc: string; city: string; lat: number; lon: number } {
  const p = k.split('|')
  const lon = Number(p[p.length - 1]), lat = Number(p[p.length - 2])
  return { cc: p[0], city: p.slice(1, p.length - 2).join('|'), lat, lon }
}

// ─── Storage ──────────────────────────────────────────────────────────────────

const TTL = 34_560_000 // 400 days
const DATA_DIR = process.env.VERCEL ? '/tmp' : path.join(/* turbopackIgnore: true */ process.cwd(), 'data')
const FILE = path.join(/* turbopackIgnore: true */ DATA_DIR, 'days.json')
const FLAG = 'reokiy:d:backfilled'
const CITY_SEEN = 'reokiy:dcityseen'

type Counter = 'visits' | 'sessions' | 'codes' | 'raffleEntries' | 'newVisitors'
type FileDay = Omit<DayAgg, 'date' | 'people'> & { du: string[] }

const emptyFileDay = (): FileDay => ({
  visits: 0, sessions: 0, codes: 0, raffleEntries: 0, newVisitors: 0,
  countries: {}, cities: {}, newCities: {}, sources: {}, sections: {}, du: [],
})

function fsRead(): { days: Record<string, FileDay>; backfilled: boolean } {
  try {
    if (!existsSync(FILE)) return { days: {}, backfilled: false }
    const raw = JSON.parse(readFileSync(FILE, 'utf-8')) as Record<string, any>
    const backfilled = !!raw._meta?.backfilled
    delete raw._meta
    return { days: raw as Record<string, FileDay>, backfilled }
  } catch { return { days: {}, backfilled: false } }
}
function fsWrite(days: Record<string, FileDay>, backfilled: boolean): void {
  try {
    if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true })
    writeFileSync(FILE, JSON.stringify({ ...days, _meta: { backfilled } }))
  } catch {}
}
function fsUpdate(date: string, fn: (d: FileDay, all: Record<string, FileDay>) => void): void {
  const { days, backfilled } = fsRead()
  const d = days[date] ?? (days[date] = emptyFileDay())
  fn(d, days)
  fsWrite(days, backfilled)
}

const bump = (m: Record<string, number>, k: string) => { m[k] = (m[k] ?? 0) + 1 }

async function kvIncr(date: string, counter: Counter): Promise<void> {
  const kv = await getRedis()
  const k = `reokiy:d:${date}`
  await Promise.all([kv.hincrby(k, counter, 1), kv.expire(k, TTL)])
}
async function kvIncrMap(prefix: string, date: string, field: string): Promise<void> {
  const kv = await getRedis()
  const k = `reokiy:${prefix}:${date}`
  await Promise.all([kv.hincrby(k, field, 1), kv.expire(k, TTL)])
}

// ─── Recording ────────────────────────────────────────────────────────────────

export async function recordVisit(v: { visitorId: string; isNewVisitor: boolean; isNewSession: boolean; geo: Geo; source: Source }): Promise<void> {
  const date = dayKey()
  const cc = v.geo.cc, ck = cityKey(v.geo)
  if (USE_KV) {
    const kv = await getRedis()
    const ops: Promise<unknown>[] = [kvIncr(date, 'visits')]
    const du = `reokiy:du:${date}`
    ops.push(Promise.all([kv.pfadd(du, v.visitorId), kv.expire(du, TTL)]))
    if (v.isNewSession) { ops.push(kvIncr(date, 'sessions')); ops.push(kvIncrMap('dsrc', date, v.source)) }
    if (v.isNewVisitor) ops.push(kvIncr(date, 'newVisitors'))
    if (cc) ops.push(kvIncrMap('dc', date, cc))
    if (ck) {
      ops.push(kvIncrMap('dcity', date, ck))
      ops.push(kv.sadd(CITY_SEEN, ck).then(n => { if (n === 1) return kvIncrMap('dnew', date, ck) }))
    }
    await Promise.all(ops)
    return
  }
  fsUpdate(date, (d, all) => {
    d.visits++
    if (!d.du.includes(v.visitorId)) d.du.push(v.visitorId)
    if (v.isNewSession) { d.sessions++; bump(d.sources, v.source) }
    if (v.isNewVisitor) d.newVisitors++
    if (cc) bump(d.countries, cc)
    if (ck) {
      const seen = Object.values(all).some(x => ck in x.cities)
      if (!seen) bump(d.newCities, ck)
      bump(d.cities, ck)
    }
  })
}

export async function recordSection(s: Section): Promise<void> {
  if (!(SECTIONS as readonly string[]).includes(s)) return
  const date = dayKey()
  if (USE_KV) return kvIncrMap('dsec', date, s)
  fsUpdate(date, d => bump(d.sections, s))
}

async function recordCounter(c: 'codes' | 'raffleEntries'): Promise<void> {
  const date = dayKey()
  if (USE_KV) return kvIncr(date, c)
  fsUpdate(date, d => { d[c]++ })
}
export const recordCode = () => recordCounter('codes')
export const recordRaffleEntry = () => recordCounter('raffleEntries')

// ─── Reading ──────────────────────────────────────────────────────────────────

function datesBetween(from: string, to: string): string[] {
  const out: string[] = []
  const t = new Date(from + 'T00:00:00Z'), end = new Date(to + 'T00:00:00Z').getTime()
  if (Number.isNaN(t.getTime()) || Number.isNaN(end)) return out
  while (t.getTime() <= end && out.length < 800) {
    out.push(t.toISOString().slice(0, 10))
    t.setUTCDate(t.getUTCDate() + 1)
  }
  return out
}

const numMap = (o: Record<string, unknown> | null | undefined): Record<string, number> => {
  const r: Record<string, number> = {}
  for (const [k, v] of Object.entries(o ?? {})) r[k] = Number(v) || 0
  return r
}

export async function readDays(from: string, to: string): Promise<DayAgg[]> {
  // Redis: fire-and-forget (days just show what exists until it lands). File mode is instant, so it still settles first.
  if (USE_KV) void ensureBackfill().catch(() => {})
  else await ensureBackfill().catch(() => {})
  const dates = datesBetween(from, to)
  if (!dates.length) return []
  if (USE_KV) {
    const kv = await getRedis()
    const p = kv.pipeline()
    for (const d of dates) {
      p.hgetall(`reokiy:d:${d}`); p.pfcount(`reokiy:du:${d}`)
      p.hgetall(`reokiy:dc:${d}`); p.hgetall(`reokiy:dcity:${d}`); p.hgetall(`reokiy:dnew:${d}`)
      p.hgetall(`reokiy:dsrc:${d}`); p.hgetall(`reokiy:dsec:${d}`)
    }
    const res = await p.exec() as unknown[]
    return dates.map((date, i) => {
      const [h, people, dc, dcity, dnew, dsrc, dsec] = res.slice(i * 7, i * 7 + 7) as [Record<string, unknown> | null, number, ...(Record<string, unknown> | null)[]]
      const agg: DayAgg = {
        date, visits: Number(h?.visits) || 0, sessions: Number(h?.sessions) || 0, people: Number(people) || 0,
        codes: Number(h?.codes) || 0, raffleEntries: Number(h?.raffleEntries) || 0, newVisitors: Number(h?.newVisitors) || 0,
        countries: numMap(dc), cities: numMap(dcity), newCities: numMap(dnew), sources: numMap(dsrc), sections: numMap(dsec),
      }
      if (h?.partial) agg.partial = true
      return agg
    })
  }
  const { days } = fsRead()
  return dates.map(date => {
    const f = days[date]
    if (!f) return { date, visits: 0, sessions: 0, people: 0, codes: 0, raffleEntries: 0, newVisitors: 0, countries: {}, cities: {}, newCities: {}, sources: {}, sections: {} }
    const { du, ...rest } = f
    return { date, ...rest, people: du?.length ?? 0 }
  })
}

/** Counts used by the public stats cards, without querying visitor or geography data. */
export async function readActivityDays(from: string, to: string): Promise<ActivityDay[]> {
  if (!USE_KV) {
    await ensureBackfill().catch(() => {})
    const { days } = fsRead()
    return datesBetween(from, to).map((date) => {
      const row = days[date]
      return { date, visits: row?.visits ?? 0, codes: row?.codes ?? 0, visitsObserved: !!row?.visits && !row.partial }
    })
  }
  void ensureBackfill().catch(() => {})
  const dates = datesBetween(from, to)
  if (!dates.length) return []
  const pipeline = (await getRedis()).pipeline()
  for (const date of dates) pipeline.hmget('reokiy:d:' + date, 'visits', 'codes', 'partial')
  const rows = await pipeline.exec() as ({ visits?: unknown; codes?: unknown; partial?: unknown } | null)[]
  return dates.map((date, i) => ({ date, visits: Number(rows[i]?.visits) || 0, codes: Number(rows[i]?.codes) || 0, visitsObserved: (Number(rows[i]?.visits) || 0) > 0 && !Number(rows[i]?.partial) }))
}

// ─── Backfill ─────────────────────────────────────────────────────────────────

let backfillRun: Promise<void> | null = null

/** Once: rebuilds visits, countries and cities for days found in the visit log (non-bots), marked partial. */
export function ensureBackfill(): Promise<void> {
  if (!backfillRun) {
    backfillRun = doBackfill()
      .then(done => { if (!done) backfillRun = null })
      .catch(e => { backfillRun = null; throw e })
  }
  return backfillRun
}

const LOCK = 'reokiy:d:backfill-lock'
type Pipe = ReturnType<Awaited<ReturnType<typeof getRedis>>['pipeline']>

/** Resolves true when the backfill is complete (or already was), false when another instance holds the lock. */
async function doBackfill(): Promise<boolean> {
  let kv: Awaited<ReturnType<typeof getRedis>> | null = null
  if (USE_KV) {
    kv = await getRedis()
    if (await kv.get(FLAG)) return true
    // one instance at a time; the lock expires on its own if that instance dies
    if ((await kv.set(LOCK, 1, { nx: true, ex: 300 })) === null) return false
  } else if (fsRead().backfilled) return true

  const { visits } = await readVisits()
  type B = { visits: number; countries: Record<string, number>; cities: Record<string, number>; newCities: Record<string, number> }
  const byDay = new Map<string, B>()
  const seen = new Set<string>()
  const sorted = visits.filter(v => !v.isBot).sort((a, b) => a.timestamp.localeCompare(b.timestamp))
  for (const v of sorted) {
    const t = Date.parse(v.timestamp)
    if (Number.isNaN(t)) continue
    const date = dayKey(t)
    const b = byDay.get(date) ?? { visits: 0, countries: {}, cities: {}, newCities: {} }
    byDay.set(date, b)
    b.visits++
    if (v.countryCode) bump(b.countries, v.countryCode)
    const ck = cityKey({ cc: v.countryCode, city: v.city, lat: v.lat, lon: v.lon })
    if (ck) {
      if (!seen.has(ck)) { seen.add(ck); bump(b.newCities, ck) }
      bump(b.cities, ck)
    }
  }

  if (kv) {
    const cmds: ((p: Pipe) => void)[] = []
    for (const [date, b] of byDay) {
      const keys = { d: `reokiy:d:${date}`, dc: `reokiy:dc:${date}`, dcity: `reokiy:dcity:${date}`, dnew: `reokiy:dnew:${date}` }
      cmds.push(p => { p.del(keys.dc, keys.dcity, keys.dnew) })
      cmds.push(p => { p.hset(keys.d, { visits: b.visits, partial: 1 }) })
      cmds.push(p => { p.expire(keys.d, TTL) })
      for (const [key, map] of [[keys.dc, b.countries], [keys.dcity, b.cities], [keys.dnew, b.newCities]] as const) {
        if (Object.keys(map).length) { cmds.push(p => { p.hset(key, map) }); cmds.push(p => { p.expire(key, TTL) }) }
      }
    }
    const seenArr = [...seen]
    for (let i = 0; i < seenArr.length; i += 500) {
      const chunk = seenArr.slice(i, i + 500) as [string, ...string[]]
      cmds.push(p => { p.sadd(CITY_SEEN, ...chunk) })
    }
    for (let i = 0; i < cmds.length; i += 200) {
      const p = kv.pipeline()
      for (const c of cmds.slice(i, i + 200)) c(p)
      await p.exec()
    }
    await kv.set(FLAG, 1) // last: a crash above just reruns the whole (idempotent) backfill
    await kv.del(LOCK)
    return true
  }
  const { days } = fsRead()
  for (const [date, b] of byDay) {
    const d = days[date] ?? (days[date] = emptyFileDay())
    d.visits = b.visits; d.countries = b.countries; d.cities = b.cities; d.newCities = b.newCities
    d.partial = true
  }
  fsWrite(days, true)
  return true
}
