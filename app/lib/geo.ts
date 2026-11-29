export type Geo = { cc?: string; country?: string; city?: string; lat?: number; lon?: number }

const num = (v: string | null) => (v != null && v !== '' && !Number.isNaN(Number(v)) ? Number(v) : undefined)

/** Geo from the Vercel edge headers: the visitor IP never leaves our infra. */
export function geoFromHeaders(h: Headers): Geo {
  const cc = h.get('x-vercel-ip-country') ?? undefined
  const cityRaw = h.get('x-vercel-ip-city')
  let city: string | undefined
  if (cityRaw) {
    try { city = decodeURIComponent(cityRaw) } catch { city = cityRaw }
  }
  let country: string | undefined
  try { country = cc ? new Intl.DisplayNames(['en'], { type: 'region' }).of(cc) : undefined } catch {}
  return { cc, country, city, lat: num(h.get('x-vercel-ip-latitude')), lon: num(h.get('x-vercel-ip-longitude')) }
}

/** "tokyo, jp" (lowercase); "" when there is no city and no cc. */
export function placeLabel(g: Geo): string {
  const city = g.city?.trim().toLowerCase()
  const cc = g.cc?.trim().toLowerCase()
  if (city && cc) return `${city}, ${cc}`
  return city || cc || ''
}
