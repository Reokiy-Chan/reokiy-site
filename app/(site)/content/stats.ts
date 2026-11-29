export interface StatItem {
  label: string
  value: number
  decimals?: number
  suffix?: string
  /** Percent change vs last month. Negative triggers the pout-and-throw gag. 0 with no deltaText shows no badge. */
  deltaPct: number
  /** Badge text shown verbatim instead of the percent (the mockup's "▲ 3" counts). */
  deltaText?: string
}

export interface StatStep {
  name: string
  /** Base token of the step tint (marquee wash + pin background). */
  bg: string
  items: StatItem[]
  /** Oversized single-number layout. */
  big?: boolean
}

export const STAT_TITLE = 'so far'

export const STAT_STEPS: StatStep[] = [
  {
    name: 'followers',
    bg: '--straw',
    items: [
      { label: 'X', value: 21.4, decimals: 1, suffix: 'k', deltaPct: 12 },
      { label: 'Fansly', value: 9.8, decimals: 1, suffix: 'k', deltaPct: 8 },
      { label: 'Discord', value: 4.1, decimals: 1, suffix: 'k', deltaPct: 5 },
    ],
  },
  {
    name: 'watching',
    bg: '--lilac',
    items: [
      { label: 'YouTube subs', value: 3.2, decimals: 1, suffix: 'k', deltaPct: 15 },
      { label: 'Twitch', value: 2.6, decimals: 1, suffix: 'k', deltaPct: -4 },
      { label: 'views', value: 1.2, decimals: 1, suffix: 'M', deltaPct: 9 },
    ],
  },
  {
    name: 'time in VRChat',
    bg: '--amber',
    big: true,
    items: [{ label: 'hours in VRChat', value: 5214, suffix: 'h', deltaPct: 6 }],
  },
  {
    name: 'work',
    bg: '--dusk',
    items: [
      { label: 'commissions', value: 86, deltaPct: 3, deltaText: '▲ 3' },
      { label: 'collabs', value: 31, deltaPct: 2, deltaText: '▲ 2' },
      { label: 'slots open', value: 2, suffix: '/4', deltaPct: 0 },
    ],
  },
]

/** Mascot captions per step (mockup-only text). */
export const STAT_CAPTIONS = [
  'Walks along the numbers, nodding.',
  'Spots Twitch went DOWN…',
  'Turns her back to you to read it… looks back… proud smile ✧',
  'Counts commissions on her fingers.',
]

export const STAT_GONE = "we don't talk about that one"
