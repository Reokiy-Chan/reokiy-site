'use client'
import { useEffect, useState } from 'react'
import type { Opt, Promo, TypeConfig } from './types'

export type LivePrices = { types: TypeConfig[]; usage: Opt[]; gallery: Opt[]; open: boolean; promos: Promo[]
  /** server clock at the answer */
  now?: number
  /** server clock minus ours: add to Date.now() for promo windows */
  offset?: number
}

/** the owner's prices, re-read every few seconds and when the tab comes back, so an edit in the admin shows without a reload.
 *  `initial` is what the server rendered; null until the first answer when there is none. */
export function useLivePrices(initial: LivePrices | null = null, every = 8000): LivePrices | null {
  const [p, setP] = useState(initial)
  useEffect(() => {
    let alive = true
    let last = ''
    const pull = () => {
      if (document.hidden) return
      fetch('/api/c/prices', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((j: LivePrices | null) => {
          if (!alive || !j) return
          const { now, ...rest } = j
          const k = JSON.stringify(rest)
          const offset = typeof now === 'number' ? now - Date.now() : 0
          if (k !== last) { last = k; setP({ ...j, offset }) }
          else setP((o) => (o && o.offset !== offset && Math.abs((o.offset ?? 0) - offset) > 2000 ? { ...o, offset } : o))
        })
        .catch(() => {})
    }
    pull()
    const t = setInterval(pull, every)
    document.addEventListener('visibilitychange', pull)
    return () => { alive = false; clearInterval(t); document.removeEventListener('visibilitychange', pull) }
  }, [every])
  return p
}
