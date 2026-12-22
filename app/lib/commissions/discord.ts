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
 * If you set DISCORD_REDIRECT_URI it overrides the host-based one for every request, so register only that one.
 * Scopes asked: identify, guilds.join (the second only matters with the bot vars above).
 *
 * Missing client id/secret or CLIENT_SESSION_SECRET: sign in sends you back with ?autherr=config and the profile menu shows a notice.
 * For local UI work without Discord, set DISCORD_DEV_LOGIN=1 (non-production only): /login signs you in as a fake client.
 */
import { createHmac, timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { signClient, clientReady, clientSecret, clientCookieOptions, CLIENT_COOKIE } from './session'

export const DISCORD_STATE_COOKIE = 'rk_dstate'

export function setClientCookie(res: NextResponse, c: { id: string; name: string; avatar: string | null }) {
  res.cookies.set(CLIENT_COOKIE, signClient(c, clientSecret()), clientCookieOptions())
}

export const discordConfigured = () => !!process.env.DISCORD_CLIENT_ID && !!process.env.DISCORD_CLIENT_SECRET && clientReady()
export const devLogin = () => process.env.DISCORD_DEV_LOGIN === '1' && process.env.NODE_ENV !== 'production'

/** The origin the browser used (Host header). `req.nextUrl.origin` can say localhost while the visitor is on commissions.localhost, which broke the state cookie. */
export const originOf = (req: { headers: Headers; nextUrl: { origin: string; protocol: string } }) => {
  const h = req.headers.get('x-forwarded-host') ?? req.headers.get('host')
  return h ? `${req.headers.get('x-forwarded-proto')?.split(',')[0] ?? req.nextUrl.protocol.replace(':', '')}://${h}` : req.nextUrl.origin
}

export const redirectUri = (origin: string) => process.env.DISCORD_REDIRECT_URI || `${origin}/api/auth/discord/callback`

/** The state cookie must be readable wherever the callback lands (it can be another subdomain in production). */
export function stateCookieOptions() {
  const prod = process.env.NODE_ENV === 'production'
  return { httpOnly: true, sameSite: 'lax' as const, secure: prod, path: '/', maxAge: 600, ...(prod ? { domain: '.reokiy.com' } : {}) }
}

export type AuthErr = 'config' | 'denied' | 'state' | 'failed'

/** Back to the page you came from with ?autherr=...; the profile menu turns it into a message and removes it. */
export function withAuthError(returnTo: string, err: AuthErr): string {
  const rel = returnTo.startsWith('/')
  const u = new URL(returnTo, rel ? 'http://x' : undefined)
  u.searchParams.set('autherr', err)
  return rel ? u.pathname + u.search + u.hash : u.toString()
}

/** Self-checking state (nonce.returnTo.hmac): lets the callback trust a sign-in even when the state cookie did not make it back
 *  (another host, a cookie-blocking tab). The cookie is still checked first; this is only the fallback. */
const b64 = (s: string) => Buffer.from(s).toString('base64url')
const mac = (body: string) => createHmac('sha256', clientSecret()).update(body).digest('base64url')
export function packState(state: string, returnTo: string, ts = Date.now()): string {
  const body = `${state}.${b64(returnTo)}.${ts}`
  return `${body}.${mac(body)}`
}
export function unpackState(v: string | null): { state: string; returnTo: string } | null {
  const parts = (v ?? '').split('.')
  if (parts.length !== 4 || !clientReady()) return null
  const body = parts.slice(0, 3).join('.')
  const a = Buffer.from(mac(body))
  const b = Buffer.from(parts[3])
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  if (Date.now() - Number(parts[2]) > 10 * 60_000) return null
  return { state: parts[0], returnTo: Buffer.from(parts[1], 'base64url').toString() }
}
