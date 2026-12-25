import { cityKey, dayKey, parseCityKey, readDays } from './daily'
import { listEvents, type ConsoleEvent } from './events'
import { getOnlineSessions } from './presence'
import { listRaffles } from './raffles'
import { readSettings } from './settings'
import { readLive } from './fansly-live'
import { listTodo } from './todo'
import { configuredPlatforms, readHistory, socialsVersion, manualMetrics } from './socials'
import { addDays, isStale, latestOf } from './console-stats'
import { MAP_VIEWS, type HomeData, type MapPoint, type MapView, type PeopleCard, type ViewData } from '@/app/(console)/admin/lib/types'

async function safe<T>(p: Promise<T>, fallback: T): Promise<T> {
  try { return await p } catch { return fallback }
}

const fmt = (n: number) => n >= 10_000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k` : n.toLocaleString('en-US')
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many)

/** Points from a { cityKey: n } map. */
function pointsFromCities(m: Record<string, number>, label: (city: string, n: number) => string): MapPoint[] {
  return Object.entries(m).filter(([, n]) => n > 0).map(([k, n]) => {
    const c = parseCityKey(k)
    return { ...c, n, label: label(c.city.toLowerCase(), n) }
  }).filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lon)).sort((a, b) => b.n - a.n)
}

/** Points from events carrying geo, grouped by city. */
function pointsFromEvents(evs: ConsoleEvent[], label: (city: string, n: number, first: ConsoleEvent) => string, bad = false): MapPoint[] {
  const groups = new Map<string, { p: MapPoint; first: ConsoleEvent }>()
  for (const e of evs) {
    const k = cityKey({ cc: e.cc, city: e.city, lat: e.lat, lon: e.lon })
    if (!k) continue
    const g = groups.get(k)
    if (g) { g.p.n++; continue }
    groups.set(k, { p: { ...parseCityKey(k), n: 1, label: '', ...(bad ? { bad: true } : {}) }, first: e })
  }
  return [...groups.values()]
    .map(({ p, first }) => ({ ...p, label: label(p.city.toLowerCase(), p.n, first) }))
    .sort((a, b) => b.n - a.n)
}

const mergeCounts = (days: Record<string, number>[]) => {
  const out: Record<string, number> = {}
  for (const d of days) for (const [k, v] of Object.entries(d)) out[k] = (out[k] ?? 0) + v
  return out
}
const realCc = (xs: (string | undefined)[]) => [...new Set(xs.filter((x): x is string => !!x))]
const countriesOf = (m: Record<string, number>) => Object.entries(m).filter(([cc, n]) => cc && n > 0).map(([cc]) => cc)
const countryKick = (prefix: string, n: number) => `${prefix} · ${n} ${plural(n, 'country', 'countries')}`

let cache30: { at: number; data: ViewData } | null = null

async function build30d(today: string): Promise<ViewData> {
  if (cache30 && Date.now() - cache30.at < 60_000) return cache30.data
  const days = await safe(readDays(addDays(today, -29), today), [])
  const points = pointsFromCities(mergeCounts(days.map(d => d.cities)), (c, n) => `${c} · ${fmt(n)}`)
  const countries = countriesOf(mergeCounts(days.map(d => d.countries)))
  const big = days.reduce((a, d) => a + d.visits, 0)
  const data: ViewData = {
    big, label: 'visits in 30 days', kick: countryKick('last 30 days', countries.length), countries, points,
    say: big ? `${fmt(big)} visits this month. that's a lot of hearts ♡` : 'nothing in the last 30 days yet. go post something ♡',
  }
  cache30 = { at: Date.now(), data }
  return data
}

let cache7: { at: number; key: string; data: Awaited<ReturnType<typeof readDays>> } | null = null
async function read7d(today: string) {
  if (cache7 && cache7.key === today && Date.now() - cache7.at < 60_000) return cache7.data
  const data = await readDays(addDays(today, -6), today)
  cache7 = { at: Date.now(), key: today, data }
  return data
}

type Histories = { p: ReturnType<typeof configuredPlatforms>[number]; h: Record<string, number> }[]
let cacheSoc: { at: number; ver: number; data: Histories } | null = null
async function readSocials(): Promise<Histories> {
  if (cacheSoc && cacheSoc.ver === socialsVersion && Date.now() - cacheSoc.at < 60_000) return cacheSoc.data
  const ver = socialsVersion
  const data = await Promise.all(configuredPlatforms().map(async p => ({ p, h: await safe(readHistory(p), {} as Record<string, number>) })))
  cacheSoc = { at: Date.now(), ver, data }
  return data
}

export async function buildHome(): Promise<HomeData> {
  const now = Date.now()
  const today = dayKey(now)
  const [online, daysToday, d30, d7, eventsAll, raffles, platformData, todo, settings, live] = await Promise.all([
    safe(getOnlineSessions(), []),
    safe(readDays(today, today), []),
    build30d(today),
    safe(read7d(today), []),
    safe(listEvents(), [] as ConsoleEvent[]),
    safe(listRaffles(), []),
    safe(readSocials(), [] as Histories),
    safe(listTodo(), []),
    safe(readSettings(), null),
    safe(readLive(), null),
  ])

  // events arrive newest-first: the 24h window and the 30-item feed both derive from one read
  const events24 = eventsAll.filter(e => e.ts >= now - 24 * 3600_000)
  const events = eventsAll.slice(0, 30)

  // live
  const liveCities: Record<string, number> = {}
  for (const s of online) {
    const k = cityKey({ cc: s.countryCode, city: s.city, lat: s.lat, lon: s.lon })
    if (k) liveCities[k] = (liveCities[k] ?? 0) + 1
  }
  const liveView: ViewData = {
    big: online.length, label: 'people here now ♡', kick: 'the world, right now · live', countries: realCc(online.map(s => s.countryCode)),
    points: pointsFromCities(liveCities, (c, n) => `${c} · ${n} here`),
    say: online.length ? `${online.length} ${plural(online.length, 'person is', 'people are')} here right now ♡` : 'quiet in here. go post something ♡',
  }

  // today
  const day = daysToday[0]
  const todayCountries = countriesOf(day?.countries ?? {})
  const todayView: ViewData = {
    big: day?.visits ?? 0, label: 'visits today', kick: countryKick('today', todayCountries.length), countries: todayCountries,
    points: pointsFromCities(day?.cities ?? {}, (c, n) => `${c} · ${fmt(n)}`),
    say: day?.visits
      ? `${todayCountries.length} ${plural(todayCountries.length, 'country', 'countries')} today. ${fmt(day.visits)} visits so far ♡`
      : 'nobody yet today. go post something ♡',
  }

  // codes
  const codeEvs = events24.filter(e => e.kind === 'code' && dayKey(e.ts) === today)
  const codeCounts: Record<string, number> = {}
  for (const e of codeEvs) if (e.obj) codeCounts[e.obj] = (codeCounts[e.obj] ?? 0) + 1
  const topCode = Object.entries(codeCounts).sort((a, b) => b[1] - a[1])[0]
  const codesView: ViewData = {
    big: codeEvs.length, label: 'codes redeemed today', kick: 'codes redeemed · today', countries: realCc(codeEvs.map(e => e.cc)),
    points: pointsFromEvents(codeEvs.filter(e => e.lat != null && e.lon != null), (c, n, e) => `${c} · ${e.obj ?? 'code'} · ${n}`),
    say: topCode ? `${topCode[0]} is the favourite today ♡` : 'no codes redeemed yet. all quiet ♡',
  }

  // new faces
  const newCities = mergeCounts(d7.map(d => d.newCities))
  const newVisitors = d7.reduce((a, d) => a + d.newVisitors, 0)
  const newCc: Record<string, number> = {}
  for (const [k, n] of Object.entries(newCities)) { const cc = k.split('|')[0]; if (cc) newCc[cc] = (newCc[cc] ?? 0) + n }
  const newView: ViewData = {
    big: newVisitors, label: 'new faces this week', kick: 'new visitors · this week', countries: countriesOf(newCc),
    points: pointsFromCities(newCities, (c, n) => `${c} · ${n} new`),
    say: newVisitors ? `${fmt(newVisitors)} new ${plural(newVisitors, 'face', 'faces')} this week. say hi? ♡` : 'no new faces this week yet ♡',
  }

  // threats
  const threatEvs = events24.filter(e => e.kind === 'threat')
  const threatsView: ViewData = {
    big: threatEvs.length, label: 'threats stopped today', kick: 'threats · last 24h · all bounced off', countries: realCc(threatEvs.map(e => e.cc)),
    points: pointsFromEvents(threatEvs.filter(e => e.lat != null && e.lon != null), (c, n, e) => `${c} · ${e.obj ?? 'threat'}${n > 1 ? ` · ${n}` : ''}`, true),
    say: threatEvs.length ? `${threatEvs.length} ${plural(threatEvs.length, 'scanner', 'scanners')} bounced off. nothing got in ♡` : 'no threats today. all calm ♡',
  }

  const views: Record<MapView, ViewData> = { live: liveView, today: todayView, '30d': d30, codes: codesView, 'new faces': newView, threats: threatsView }
  for (const v of MAP_VIEWS) views[v] = { ...views[v], countries: realCc(views[v].countries) }

  // people
  const key30 = dayKey(now - 30 * 24 * 3600_000)
  const manualPlatforms = manualMetrics()
  const people: PeopleCard[] = platformData.map(({ p, h }) => {
    const manual = manualPlatforms.includes(p)
    const l = latestOf(h)
    const base = Object.keys(h).sort().filter(d => d <= key30).pop()
    const b = base ? h[base] : undefined
    const deltaPct = l && b != null && b > 0 ? Math.round(((l.count - b) / b) * 100) : null
    return { platform: p, count: l?.count ?? null, deltaPct, manual, stale: manual && isStale(h, now), updated: l?.date ?? null }
  })

  // right now
  const secs: Record<string, number> = {}
  for (const s of online) { const k = s.section || 'somewhere'; secs[k] = (secs[k] ?? 0) + 1 }
  const rightNow = Object.entries(secs).map(([section, n]) => ({ section, n })).sort((a, b) => b.n - a.n)

  // raffles
  const activeRaffles = raffles.filter(r => r.status === 'active')
  const endsMs = (r: { endsAt?: string }) => { const t = r.endsAt ? Date.parse(r.endsAt) : NaN; return Number.isNaN(t) ? Infinity : t }
  const active = [...activeRaffles].sort((a, b) => endsMs(a) - endsMs(b)).slice(0, 2)
    .map(r => ({ id: r.id, title: r.title, entries: r.entries.length, ...(r.endsAt ? { endsAt: r.endsAt } : {}) }))

  const threats10m = threatEvs.filter(e => e.ts >= now - 600_000).length
  const attackMode = !!settings?.attackMode
  const mode = settings?.maintenanceMode ? 'maintenance' : attackMode || threats10m >= 20 ? 'attack' : 'quiet'

  return {
    now, views,
    events: [...events].reverse(),
    raffles: { totalEntries: activeRaffles.reduce((a, r) => a + r.entries.length, 0), active },
    codesToday: codeEvs.map(e => ({ code: e.obj ?? '', ...(e.cc ? { cc: e.cc } : {}), ts: e.ts })).sort((a, b) => a.ts - b.ts),
    people, rightNow, todo,
    status: { mode, attackMode, threats10m },
    live: { isLive: !!live?.isLive, ...(live?.liveSince ? { liveSince: live.liveSince } : {}) },
  }
}
