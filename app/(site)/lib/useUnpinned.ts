'use client'
import { useSyncExternalStore } from 'react'

/** Pinned sections become unpinned vertical lists below 768 px and for reduced motion. */
export const UNPINNED_QUERY = '(max-width: 767px), (prefers-reduced-motion: reduce)'

const subscribe = (cb: () => void) => {
  const mq = matchMedia(UNPINNED_QUERY)
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}

/** True while the unpinned list layout is showing (re-evaluated on change; false on the server). */
export function useUnpinned(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => matchMedia(UNPINNED_QUERY).matches,
    () => false,
  )
}
