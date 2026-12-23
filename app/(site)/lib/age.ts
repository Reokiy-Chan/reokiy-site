/** The +18 gate is skipped for this long after the visitor said yes. */
export const AGE_TTL = 30 * 60 * 1000

/** True while an acceptance timestamp (ms) is still fresh. */
export function ageFresh(t: number, now = Date.now()): boolean {
  return t > 0 && t <= now + 1000 && now - t < AGE_TTL
}

/** Share age acceptance within the two site families, using host-only cookies everywhere else. */
export function ageCookieScope(hostname: string, protocol: string): string {
  if (protocol !== 'https:') return ''
  const domain = ['reokiy.com', 'reokiy.s7lver.xyz'].find((d) => hostname === d || hostname.endsWith(`.${d}`))
  return `; Secure${domain ? `; Domain=.${domain}` : ''}`
}
