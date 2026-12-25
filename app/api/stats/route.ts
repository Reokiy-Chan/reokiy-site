import { NextResponse, after } from 'next/server'
import { automaticMetrics, maybeCapture, readHistory, type Metric } from '@/app/lib/socials'
import { readStoredCollabs } from '@/app/lib/collabs'
import { listOrders } from '@/app/lib/commissions/orders'
import { compareActivity } from '@/app/lib/activity-comparison'
import { dayKey, readActivityDays } from '@/app/lib/daily'
import { readSettings } from '@/app/lib/settings'
import { getConfig } from '@/app/lib/commissions/config'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type Live = { label?: string; exactValue?: number; comparisonLabel?: string; value: number; decimals?: number; suffix?: string; deltaPct?: number; deltaText?: string; history?: number[] }

// content label (app/(site)/content/stats.ts) -> where the number really lives
const SOCIAL: Record<string, Metric> = { X: 'x', Fansly: 'fansly', Discord: 'discord', 'Bluesky followers': 'bluesky', 'Fansly post likes': 'fanslyLikes' }

const DAY = 86_400_000
const keyOf = (t: number) => new Date(t).toISOString().slice(0, 10)

/** Latest captured day, change against ~30 days back, last value of each month for the sparkline. A platform with no capture is left out (the page keeps its content value). */
async function social(p: Metric): Promise<Live | null> {
  const h = await readHistory(p)
  const days = Object.keys(h).sort()
  if (!days.length) return null
  const now = h[days[days.length - 1]]
  if (!(now >= 0)) return null
  const ago = keyOf(new Date(days[days.length - 1]).getTime() - 30 * DAY)
  const prevDay = [...days].reverse().find((d) => d <= ago)
  const prev = prevDay ? h[prevDay] : 0
  const byMonth = new Map<string, number>()
  for (const d of days) byMonth.set(d.slice(0, 7), h[d])
  const history = [...byMonth.values()].slice(-12).map((v) => Math.round(v) / 1000)
  const deltaPct = prev > 0 ? Math.round(((now - prev) / prev) * 100) : 0
  if (p === 'hours' || p === 'steamHours') return { value: now, suffix: 'h', deltaPct }
  if ((p === 'views' || p === 'xViews') && now >= 1_000_000) return { value: Math.round(now / 100_000) / 10, decimals: 1, suffix: 'M', deltaPct }
  // small numbers are shown as they are: 0.3k reads like an estimate
  if (now < 1000) return { value: now, deltaPct }
  return { value: Math.round(now / 100) / 10, decimals: 1, suffix: 'k', deltaPct, history: history.length > 1 ? history : undefined }
}

/** Public, read-only: the real numbers behind #stats. Cached for 5 minutes. */
export async function GET() {
  after(() => maybeCapture(6 * 3600_000))
  const auto = automaticMetrics()
  const items: Record<string, Live> = {}
  await Promise.all(Object.entries({ ...SOCIAL, views: 'views', 'hours in VRChat': 'hours' } satisfies Record<string, Metric>).map(async ([label, p]) => { try { const v = await social(p); if (v) items[label] = v } catch {} }))
  if (auto.includes('xViews')) {
    const views = await social('xViews')
    if (views) items['X views · latest 10 posts'] = { ...views, deltaPct: 0, history: undefined }
  }
  if (auto.includes('steamHours')) {
    const hours = await social('steamHours')
    if (hours) items['hours in VRChat'] = { ...hours, label: 'VRChat hours on Steam' }
  }
  try {
    const today = dayKey()
    const midnight = Date.parse(today + 'T00:00:00Z')
    const from = keyOf(midnight - 30 * DAY)
    const previousFrom = keyOf(midnight - 60 * DAY)
    const through = keyOf(midnight - DAY)
    const [settings, days] = await Promise.all([readSettings(), readActivityDays(previousFrom, through)])
    for (const [label, field] of [['site visits · 30 days', 'visits'], ['codes redeemed · 30 days', 'codes']] as const) {
      if (field === 'visits' && !settings.trackingEnabled) continue
      const { current, previous, deltaPct } = compareActivity(days, from, previousFrom, through, field)
      if (current || previous) {
        const comparison = { exactValue: current, deltaPct: deltaPct ?? 0, comparisonLabel: 'vs preceding 30 days' }
        items[label] = current >= 1000
          ? { ...comparison, value: Math.round(current / 100) / 10, decimals: 1, suffix: 'k' }
          : { ...comparison, value: current }
      }
    }
  } catch {}
  try {
    const [cfg, orders] = await Promise.all([getConfig(), listOrders()])
    const fin = new Set(cfg.statuses.filter((s) => s.finished).map((s) => s.id))
    const done = orders.filter((o) => fin.has(o.status))
    const recent = done.filter((o) => Date.now() - (o.events.at(-1)?.at ?? o.createdAt) < 30 * DAY).length
    items.commissions = { value: done.length, deltaPct: 0, deltaText: recent ? `▲ ${recent}` : undefined }
  } catch {}
  try {
    const c = await readStoredCollabs()
    if (c?.items.length) items.collabs = { value: c.items.length }
  } catch {}
  return NextResponse.json({ items }, { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=900' } })
}
