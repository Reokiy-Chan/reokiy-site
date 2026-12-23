/** The shop is already available at /c on every site host. A dedicated commissions host is optional. */
export function resolveShopUrl(origin: string, configured?: string): string {
  let url = new URL(origin)
  if (configured?.trim()) {
    try {
      const candidate = new URL(configured.trim())
      if (['http:', 'https:'].includes(candidate.protocol) && !candidate.username && !candidate.password && !candidate.search && !candidate.hash) url = candidate
    } catch { /* use the current site's shop */ }
  }
  const path = url.pathname.replace(/\/+$/, '')
  if (path) return url.origin + path
  return url.hostname.startsWith('commissions.') ? url.origin : `${url.origin}/c`
}

/** The private console and main site live at the main origin, even for a dedicated shop host. */
export function mainSiteOrigin(url: string): string {
  const main = new URL(url)
  main.hostname = main.hostname.replace(/^commissions\./, '')
  return main.origin
}
