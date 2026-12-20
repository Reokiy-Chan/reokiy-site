/** where the commissions site lives. Derived from where you are, so it follows the port in dev (3474, 3475…) and the host in production. */
const FALLBACK = process.env.NEXT_PUBLIC_COMMISSIONS_URL ?? (process.env.NODE_ENV === 'production' ? 'https://commissions.reokiy.com' : 'http://commissions.localhost:3475')

export function commissionsUrl(): string {
  if (typeof location === 'undefined') return FALLBACK
  const { protocol, hostname, port } = location
  if (hostname === 'localhost' || hostname.endsWith('.localhost')) return `${protocol}//commissions.localhost${port ? `:${port}` : ''}`
  if (hostname.startsWith('commissions.')) return location.origin
  if (process.env.NEXT_PUBLIC_COMMISSIONS_URL) return process.env.NEXT_PUBLIC_COMMISSIONS_URL
  return `${protocol}//commissions.${hostname.replace(/^www\./, '')}${port ? `:${port}` : ''}`
}

/** same thing as a hook: the server and the first client render use the fallback, then it settles on the real one (no hydration mismatch) */
import { useEffect, useState } from 'react'
export function useCommissionsUrl(): string {
  const [u, setU] = useState(FALLBACK)
  useEffect(() => setU(commissionsUrl()), [])
  return u
}

/** the main site, seen from the commissions host (commissions.localhost:3474 -> localhost:3474, commissions.reokiy.com -> reokiy.com) */
export function mainUrl(): string {
  if (typeof location === 'undefined') return '/'
  const { protocol, hostname, port } = location
  const h = hostname === 'commissions.localhost' ? 'localhost' : hostname.replace(/^commissions\./, '')
  return `${protocol}//${h}${port ? `:${port}` : ''}`
}
