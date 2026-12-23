import { mainSiteOrigin, resolveShopUrl } from '../../lib/shop-url'
import { useEffect, useState } from 'react'

/** Use the existing same-origin route unless a separate shop URL is explicitly configured. */
const CONFIGURED = process.env.NEXT_PUBLIC_COMMISSIONS_URL
const FALLBACK = '/c'

export function commissionsUrl(): string {
  if (typeof location === 'undefined') return FALLBACK
  const local = location.hostname === 'localhost' || location.hostname.endsWith('.localhost') || location.hostname === '127.0.0.1'
  return resolveShopUrl(location.origin, local ? undefined : CONFIGURED)
}

/** same thing as a hook: the server and the first client render use the fallback, then it settles on the real one (no hydration mismatch) */
export function useCommissionsUrl(): string {
  const [u, setU] = useState(FALLBACK)
  useEffect(() => setU(commissionsUrl()), [])
  return u
}

/** the main site, seen from the commissions host (commissions.localhost:3474 -> localhost:3474, commissions.reokiy.com -> reokiy.com) */
export function mainUrl(): string {
  if (typeof location === 'undefined') return '/'
  return mainSiteOrigin(location.origin)
}
