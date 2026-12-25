export interface StatItem {
  label: string
  value: number
  decimals?: number
  suffix?: string
  exactValue?: number
  comparisonLabel?: string
  /** Percent change vs last month. Negative triggers the pout-and-throw gag. 0 with no deltaText shows no badge. */
  deltaPct: number
  /** Badge text shown verbatim instead of the percent (the mockup's "▲ 3" counts). */
  deltaText?: string
  /** 12 monthly values, oldest first, for the hover sparkline. Without it the card only shows the monthly change. */
  history?: number[]
}

export interface StatStep {
  name: string
  /** Base token of the step tint (marquee wash + pin background). */
  bg: string
  items: StatItem[]
  /** Oversized single-number layout. */
  big?: boolean
}

function zero(label: string): StatItem {
  return { label, value: 0, deltaPct: 0 }
}

export const STAT_TITLE = 'so far'

/** Only labels and layout: every number comes from /api/stats or the shop. A label with no real number yet is not shown. */
export const STAT_STEPS: StatStep[] = [
  { name: 'followers', bg: '--straw', items: ['X', 'Fansly', 'Discord'].map(zero) },
  { name: 'watching', bg: '--lilac', items: ['site visits · 30 days', 'X views · latest 10 posts', 'views'].map(zero) },
  { name: 'community', bg: '--rose', items: ['Bluesky followers', 'Fansly post likes', 'codes redeemed · 30 days'].map(zero) },
  { name: 'time in VRChat', bg: '--amber', big: true, items: ['hours in VRChat'].map(zero) },
  { name: 'work', bg: '--dusk', items: ['commissions', 'collabs', 'slots open'].map(zero) },
]

export const STAT_GONE = "we don't talk about that one"
