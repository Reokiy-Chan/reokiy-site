import { createHmac, timingSafeEqual } from 'crypto'
import { cookies } from 'next/headers'
import type { NextRequest } from 'next/server'

export type ClientSession = { id: string; name: string; avatar: string | null; iat: number }

export const CLIENT_COOKIE = 'rk_client'
export const CLIENT_MAX_AGE = 30 * 86400

/** Sign-in needs the secret. Without it (a deploy missing the variable) visitors are simply signed out: pages must not 500. */
export const clientReady = () => !!process.env.CLIENT_SESSION_SECRET || process.env.NODE_ENV !== 'production'

export function clientSecret(): string {
  const s = process.env.CLIENT_SESSION_SECRET
  if (s) return s
  if (process.env.NODE_ENV === 'production') throw new Error('CLIENT_SESSION_SECRET is not set')
  console.warn('[commissions] CLIENT_SESSION_SECRET unset, using dev-only fallback')
  return 'dev-only-client-session-secret'
}

const hmac = (b64: string, secret: string) => createHmac('sha256', secret).update(b64).digest('hex')

export function signClient(s: Omit<ClientSession, 'iat'> & { iat?: number }, secret: string): string {
  const b64 = Buffer.from(JSON.stringify({ ...s, iat: s.iat ?? Date.now() })).toString('base64url')
  return `${b64}.${hmac(b64, secret)}`
}

export function verifyClient(token: string | undefined, secret: string, maxAgeSec = CLIENT_MAX_AGE): ClientSession | null {
  if (!token) return null
  const [b64, sig] = token.split('.')
  if (!b64 || !sig) return null
  const want = Buffer.from(hmac(b64, secret))
  const got = Buffer.from(sig)
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null
  try {
    const d = JSON.parse(Buffer.from(b64, 'base64url').toString('utf-8')) as ClientSession
    if (!d.id || !d.name || typeof d.iat !== 'number') return null
    const age = Date.now() - d.iat
    if (age < -60_000 || age > maxAgeSec * 1000) return null
    return d
  } catch {
    return null
  }
}

/** The two site families where the main site and the commissions shop share accounts. */
function clientDomain(hostname: string): string | undefined {
  for (const domain of ['reokiy.com', 'reokiy.s7lver.xyz']) {
    if (hostname === domain || hostname.endsWith(`.${domain}`)) return `.${domain}`
  }
  return undefined
}

/** Only a local path or a registered site origin; anything else falls back to "/". */
export function safeReturnTo(r: string | null | undefined): string {
  if (!r || /[\u0000-\u0020\u007f-\u009f\\]/.test(r)) return '/'
  const BASE = 'https://reokiy.com'
  try {
    const u = new URL(r, BASE)
    if (r.startsWith('/')) return !r.startsWith('//') && u.origin === BASE ? r : '/'
    const h = u.hostname
    const prodOk = u.protocol === 'https:' && !u.port && (!!clientDomain(h) || h === 'reokiy-site.vercel.app')
    const devOk = process.env.NODE_ENV !== 'production' && u.protocol === 'http:' && (h === 'localhost' || h.endsWith('.localhost') || h === '127.0.0.1')
    if ((prodOk || devOk) && !u.username && !u.password) return r
  } catch {}
  return '/'
}

export async function getClient(req?: NextRequest): Promise<ClientSession | null> {
  const token = req ? req.cookies.get(CLIENT_COOKIE)?.value : (await cookies()).get(CLIENT_COOKIE)?.value
  if (!clientReady()) return null
  return verifyClient(token, clientSecret())
}

export function clientCookieOptions(origin: string) {
  const url = new URL(origin)
  const secure = url.protocol === 'https:' || process.env.NODE_ENV === 'production'
  const domain = url.protocol === 'https:' ? clientDomain(url.hostname) : undefined
  return { httpOnly: true, sameSite: 'lax' as const, secure, path: '/', maxAge: CLIENT_MAX_AGE, ...(domain ? { domain } : {}) }
}

/** Cross-host return redirects are safe only within a site family sharing the session cookie. */
export function canShareClientSession(first: string, second: string): boolean {
  const a = new URL(first), b = new URL(second)
  if (a.origin === b.origin) return true
  const domain = clientCookieOptions(first).domain
  return !!domain && domain === clientCookieOptions(second).domain
}
