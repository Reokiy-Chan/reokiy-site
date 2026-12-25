import type { ConsoleEvent } from '@/app/lib/events'
import type { TodoItem } from '@/app/lib/todo'
import type { Metric, Platform, StatsEnv } from '@/app/lib/socials'

export type MapView = 'live' | 'today' | '30d' | 'codes' | 'new faces' | 'threats'
export const MAP_VIEWS: MapView[] = ['live', 'today', '30d', 'codes', 'new faces', 'threats']
export interface MapPoint { cc: string; city: string; lat: number; lon: number; n: number; label: string; bad?: boolean }
export interface ViewData { big: number; label: string; kick: string; countries: string[]; points: MapPoint[]; say: string }
export interface PeopleCard { platform: Platform; count: number | null; deltaPct: number | null; manual: boolean; stale: boolean; updated: string | null }
export interface HomeData {
  now: number
  views: Record<MapView, ViewData>
  events: ConsoleEvent[]                                  // newest 30, ordered oldest → newest
  raffles: { totalEntries: number; active: { id: string; title: string; entries: number; endsAt?: string }[] }  // active: max 2, soonest endsAt first
  codesToday: { code: string; cc?: string; ts: number }[] // from today's 'code' events, oldest → newest
  people: PeopleCard[]                                    // configuredPlatforms() order
  rightNow: { section: string; n: number }[]              // presence grouped by section, desc; entries without section → 'somewhere'
  todo: TodoItem[]
  status: { mode: 'quiet' | 'attack' | 'maintenance'; attackMode: boolean; threats10m: number }
  live: { isLive: boolean; liveSince?: string }
}
export type Range = '7d' | '30d' | '90d'
export interface StatsData {
  range: Range
  days: { date: string; visits: number; people: number | null; codes: number }[]   // people null on partial (backfilled) days
  prev: { visits: number; people: number; codes: number }                          // totals of the previous equal-length window
  sources: { source: string; pct: number }[]                                       // desc, integer pct summing to 100 (largest-remainder)
  sections: { section: string; pct: number }[]
  socials: { platform: Platform; points: { date: string; count: number }[] }[]     // this calendar year, Madrid
  manual: { platform: Metric; count: number | null; updated: string | null; stale: boolean }[]
  automatic: StatsData['manual']
  missingEnv: StatsEnv[]
}
