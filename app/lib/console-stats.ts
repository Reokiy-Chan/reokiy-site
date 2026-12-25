import { dayKey, readDays } from './daily'
import { configuredPlatforms, readHistory, socialsVersion, EXTRA, manualMetrics, automaticMetrics, missingStatsEnv } from './socials'
import type { Range, StatsData } from '@/app/(console)/admin/lib/types'

export const addDays = (key: string, n: number): string => {
  const d = new Date(key + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Latest dated entry of a history, or null. */
export function latestOf(h: Record<string, number>): { date: string; count: number } | null {
  const dates = Object.keys(h).sort()
  const date = dates[dates.length - 1]
  return date ? { date, count: h[date] } : null
}

/** Is the latest value missing or older than 7 days? */
export function isStale(h: Record<string, number>, now = Date.now()): boolean {
  const l = latestOf(h)
  return !l || l.date < dayKey(now - 7 * 24 * 3600_000)
}

/** Integer percentages summing to 100 (largest remainder), descending. */
export function percentages(m: Record<string, number>): { key: string; pct: number }[] {
  const rows = Object.entries(m).filter(([, v]) => v > 0)
  const total = rows.reduce((a, [, v]) => a + v, 0)
  if (!total) return []
  const items = rows.map(([key, v]) => {
    const exact = (v / total) * 100
    return { key, v, pct: Math.floor(exact), rem: exact - Math.floor(exact) }
  })
  let left = 100 - items.reduce((a, i) => a + i.pct, 0)
  for (const i of [...items].sort((a, b) => b.rem - a.rem || b.v - a.v)) { if (left <= 0) break; i.pct++; left-- }
  return items.sort((a, b) => b.pct - a.pct || b.v - a.v).map(i => ({ key: i.key, pct: i.pct }))
}

const merge = (into: Record<string, number>, from: Record<string, number>) => {
  for (const [k, v] of Object.entries(from)) into[k] = (into[k] ?? 0) + v
}

const statsCache = new Map<Range, { at: number; day: string; ver: number; data: StatsData }>()

export async function buildStats(range: Range): Promise<StatsData> {
  const c = statsCache.get(range)
  if (c && c.day === dayKey() && c.ver === socialsVersion && Date.now() - c.at < 60_000) return c.data
  const ver = socialsVersion
  const data = await computeStats(range)
  statsCache.set(range, { at: Date.now(), day: dayKey(), ver, data })
  return data
}

async function computeStats(range: Range): Promise<StatsData> {
  const n = range === '7d' ? 7 : range === '30d' ? 30 : 90
  const now = Date.now()
  const today = dayKey(now)
  const from = addDays(today, -(n - 1))
  const [cur, prevDays] = await Promise.all([
    readDays(from, today).catch(() => []),
    readDays(addDays(from, -n), addDays(from, -1)).catch(() => []),
  ])
  const sources: Record<string, number> = {}, sections: Record<string, number> = {}
  for (const d of cur) { merge(sources, d.sources); merge(sections, d.sections) }
  const prev = { visits: 0, people: 0, codes: 0 }
  for (const d of prevDays) { prev.visits += d.visits; prev.people += d.partial ? 0 : d.people; prev.codes += d.codes }

  const year = today.slice(0, 4)
  const platforms = configuredPlatforms()
  const hist = await Promise.all(platforms.map(p => readHistory(p).catch(() => ({} as Record<string, number>))))
  const socials = platforms.map((platform, i) => ({
    platform,
    points: Object.entries(hist[i]).filter(([d]) => d.startsWith(year)).sort(([a], [b]) => a.localeCompare(b)).map(([date, count]) => ({ date, count })),
  }))
  const extra = await Promise.all(EXTRA.map(async p => ({ p, h: await readHistory(p).catch(() => ({} as Record<string, number>)) })))
  const histories = new Map([...platforms.map((p, i) => ({ p, h: hist[i] })), ...extra].map(({ p, h }) => [p, h]))
  const row = (platform: import('./socials').Metric) => {
    const history = histories.get(platform) ?? {}
    const latest = latestOf(history)
    return { platform, count: latest?.count ?? null, updated: latest?.date ?? null, stale: isStale(history, now) }
  }
  const manual = manualMetrics().map(row)
  const automatic = automaticMetrics().map(row)

  return {
    range,
    days: cur.map(d => ({ date: d.date, visits: d.visits, people: d.partial ? null : d.people, codes: d.codes })),
    prev,
    sources: percentages(sources).map(x => ({ source: x.key, pct: x.pct })),
    sections: percentages(sections).map(x => ({ section: x.key, pct: x.pct })),
    socials,
    manual,
    automatic,
    missingEnv: missingStatsEnv(),
  }
}
