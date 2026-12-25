/** Reject browser writes initiated by another origin. Clients without browser origin headers still require authentication. */
export function allowsSameOriginWrite(method: string, url: URL, headers: Headers): boolean {
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true
  const site = headers.get('sec-fetch-site')
  if (site === 'cross-site' || site === 'same-site') return false
  const origin = headers.get('origin')
  return origin === null || origin === url.origin
}
