/**
 * Visitor Discord sign-in (OAuth2 authorization code flow): /api/auth/discord/login -> discord.com/oauth2/authorize
 * -> /api/auth/discord/callback -> signed `rk_client` cookie (see session.ts) -> back to where you were.
 *
 * ENV VARS (put them in .env.local, never commit them):
 *   DISCORD_CLIENT_ID      Discord developer portal > your application > OAuth2 > Client ID
 *   DISCORD_CLIENT_SECRET  same page > Client Secret (Reset Secret to see it once)
 *   CLIENT_SESSION_SECRET  any long random string (signs the session cookie; required in production)
 *   DISCORD_REDIRECT_URI   optional. Leave it UNSET locally: the redirect is built from the host you are on
 *   DISCORD_GUILD_ID + DISCORD_BOT_TOKEN  optional, to auto-join signed-in people to your server
 *
 * REDIRECT URLs to register at discord.com/developers/applications > OAuth2 > Redirects (exact match, no trailing slash):
 *   http://localhost:3475/api/auth/discord/callback              (main site, local)
 *   http://commissions.localhost:3475/api/auth/discord/callback  (commissions site, local)
 *   https://reokiy.com/api/auth/discord/callback                 (production, main site)
 *   https://commissions.reokiy.com/api/auth/discord/callback     (production, commissions)
 *   https://reokiy.s7lver.xyz/api/auth/discord/callback            (alternate site)
 *   https://commissions.reokiy.s7lver.xyz/api/auth/discord/callback
 *   https://reokiy-site.vercel.app/api/auth/discord/callback       (registered Vercel host)
 * If you set DISCORD_REDIRECT_URI it overrides the host-based one. Sign-in starts on that callback host.
 * Scopes asked: identify, guilds.join (the second only matters with the bot vars above).
 *
 * Missing client id/secret or CLIENT_SESSION_SECRET: sign in sends you back with ?autherr=config and the profile menu shows a notice.
 * For local UI work without Discord, set DISCORD_DEV_LOGIN=1 (non-production only): /login signs you in as a fake client.
 */
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { signClient, clientReady, clientSecret, clientCookieOptions, CLIENT_COOKIE } from './session'

export function setClientCookie(res: NextResponse, c: { id: string; name: string; avatar: string | null }, origin: string) {
  res.cookies.set(CLIENT_COOKIE, signClient(c, clientSecret()), clientCookieOptions(origin))
}

export const discordConfigured = () => !!process.env.DISCORD_CLIENT_ID && !!process.env.DISCORD_CLIENT_SECRET && clientReady()
export const devLogin = () => process.env.DISCORD_DEV_LOGIN === '1' && process.env.NODE_ENV !== 'production'

/** The origin the browser used (Host header). `req.nextUrl.origin` can say localhost while the visitor is on commissions.localhost, which broke the state cookie. */
export const originOf = (req: { headers: Headers; nextUrl: { origin: string; protocol: string } }) => {
  const h = req.headers.get('x-forwarded-host') ?? req.headers.get('host')
  return h ? `${req.headers.get('x-forwarded-proto')?.split(',')[0] ?? req.nextUrl.protocol.replace(':', '')}://${h}` : req.nextUrl.origin
}

export const redirectUri = (origin: string) => process.env.DISCORD_REDIRECT_URI || `${origin}/api/auth/discord/callback`

/** Each attempt has its own host-only cookie, even when two sign-ins start in parallel. */
export function stateCookieOptions(origin: string) {
  const secure = new URL(origin).protocol === 'https:' || process.env.NODE_ENV === 'production'
  return { httpOnly: true, sameSite: 'lax' as const, secure, path: '/', maxAge: 600 }
}

export function stateCookieName(nonce: string, origin: string): string {
  return `${stateCookieOptions(origin).secure ? '__Host-' : ''}rk_dstate_${nonce}`
}

export type AuthErr = 'config' | 'denied' | 'state' | 'failed'

/** Back to the page you came from with ?autherr=...; the profile menu turns it into a message and removes it. */
export function withAuthError(returnTo: string, err: AuthErr): string {
  const rel = returnTo.startsWith('/')
  const u = new URL(returnTo, rel ? 'http://x' : undefined)
  u.searchParams.set('autherr', err)
  return rel ? u.pathname + u.search + u.hash : u.toString()
}

/** The signed state authenticates the return URL and a hash of the independent browser-only secret. */
const b64 = (s: string) => Buffer.from(s).toString('base64url')
const mac = (body: string) => createHmac('sha256', clientSecret()).update(body).digest('base64url')
const bindingHash = (secret: string) => createHash('sha256').update(secret).digest('base64url')
const equal = (first: string, second: string) => {
  const a = Buffer.from(first), b = Buffer.from(second)
  return a.length === b.length && timingSafeEqual(a, b)
}
const NONCE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
export function packState(nonce: string, returnTo: string, browserSecret: string, ts = Date.now()): string {
  const body = `${nonce}.${b64(returnTo)}.${ts}.${bindingHash(browserSecret)}`
  return `${body}.${mac(body)}`
}

export function newDiscordState(returnTo: string) {
  const nonce = randomUUID()
  const browserSecret = randomBytes(32).toString('base64url')
  return { nonce, browserSecret, state: packState(nonce, returnTo, browserSecret) }
}

export function unpackState(v: string | null): { nonce: string; returnTo: string; binding: string } | null {
  const parts = (v ?? '').split('.')
  if (parts.length !== 5 || !clientReady() || !NONCE.test(parts[0]) || !/^\d{13}$/.test(parts[2]) || !/^[A-Za-z0-9_-]{43}$/.test(parts[3])) return null
  if (!equal(mac(parts.slice(0, 4).join('.')), parts[4])) return null
  const age = Date.now() - Number(parts[2])
  if (age < -60_000 || age > 10 * 60_000) return null
  return { nonce: parts[0], returnTo: Buffer.from(parts[1], 'base64url').toString(), binding: parts[3] }
}

export function matchesDiscordState(state: NonNullable<ReturnType<typeof unpackState>>, browserSecret: string | undefined): boolean {
  return !!browserSecret && /^[A-Za-z0-9_-]{43}$/.test(browserSecret) && equal(state.binding, bindingHash(browserSecret))
}
