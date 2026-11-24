// Trip memory: what the visitor did this visit, so the mascot can remember. sessionStorage key `rk-trip`.
// No imports: the node test loads this file directly.
export type Trip = {
  commissioned?: string
  rafflEntered?: boolean
  won?: boolean
  redeemed?: boolean
  linksOpened: string[]
  musicPlayed?: boolean
  last?: string
  sleepy?: boolean
}

const KEY = 'rk-trip'

export function getTrip(): Trip {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (raw) {
      const t = JSON.parse(raw)
      if (t && typeof t === 'object') return { ...t, linksOpened: Array.isArray(t.linksOpened) ? t.linksOpened : [] }
    }
  } catch {}
  return { linksOpened: [] }
}

export function markTrip(patch: Partial<Trip>): Trip {
  const cur = getTrip()
  const next: Trip = { ...cur, ...patch, linksOpened: [...new Set([...cur.linksOpened, ...(patch.linksOpened ?? [])])] }
  try { sessionStorage.setItem(KEY, JSON.stringify(next)) } catch {}
  return next
}

// Test override: ?var=sleepy:1 forces true, sleepy:0 forces false (nothing stored).
function forcedSleepy(): boolean | null {
  try {
    const v = new URLSearchParams(location.search).get('var')
    for (const part of v?.split(',') ?? []) {
      const [k, i] = part.split(':')
      if (k === 'sleepy' && (i === '0' || i === '1')) return i === '1'
    }
  } catch {}
  return null
}

export function isSleepy(): boolean {
  const f = forcedSleepy()
  if (f !== null) return f
  const t = getTrip()
  if (typeof t.sleepy === 'boolean') return t.sleepy
  const s = Math.random() < 0.25
  markTrip({ sleepy: s })
  return s
}

export function rememberedLine(section: 'raffles' | 'links'): string | null {
  const t = getTrip()
  if (section === 'raffles') return t.commissioned ? 'a commission AND luck? greedy ♡' : null
  if (t.won) return 'told you'
  if (t.sleepy || t.musicPlayed) return 'that song put me to sleep'
  if (t.rafflEntered) return 'next time ♡'
  return null
}
