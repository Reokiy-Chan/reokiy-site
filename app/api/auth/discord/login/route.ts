import { NextRequest, NextResponse } from 'next/server'
import { canShareClientSession, safeReturnTo } from '@/app/lib/commissions/session'
import { originOf, devLogin, discordConfigured, newDiscordState, redirectUri, setClientCookie, stateCookieName, stateCookieOptions, withAuthError } from '@/app/lib/commissions/discord'

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams
  const origin = originOf(req)
  const returnTo = safeReturnTo(q.get('returnTo'))
  const dest = (p: string) => (p.startsWith('/') ? new URL(p, origin) : new URL(p))
  const redirect = (url: URL) => NextResponse.redirect(url, { headers: { 'Cache-Control': 'no-store' } })

  if (!discordConfigured()) {
    if (devLogin()) {
      const as = q.get('as')
      const res = redirect(dest(returnTo))
      setClientCookie(res, { id: as ?? 'dev-client', name: q.get('name') ?? as ?? 'mochi.vr', avatar: null }, origin)
      return res
    }
    console.warn('[discord] DISCORD_CLIENT_ID / DISCORD_CLIENT_SECRET / CLIENT_SESSION_SECRET are not set: sign in is unavailable')
    return redirect(dest(withAuthError(returnTo, 'config')))
  }

  let callback: URL
  try { callback = new URL(redirectUri(origin)) } catch { return redirect(dest(withAuthError(returnTo, 'config'))) }
  if (!['http:', 'https:'].includes(callback.protocol) || callback.username || callback.password || callback.pathname !== '/api/auth/discord/callback' || callback.search || callback.hash) {
    return redirect(dest(withAuthError(returnTo, 'config')))
  }
  const intended = dest(returnTo)
  const path = intended.pathname + intended.search + intended.hash
  // Start on the callback host so the host-only OAuth cookie will be sent back by the browser.
  const scopedReturn = intended.origin !== callback.origin && canShareClientSession(intended.origin, callback.origin) ? intended.href : path
  if (callback.origin !== origin) {
    if (q.has('handoff')) return redirect(dest(withAuthError(returnTo, 'config')))
    const login = new URL('/api/auth/discord/login', callback.origin)
    login.searchParams.set('returnTo', scopedReturn)
    login.searchParams.set('handoff', '1')
    return redirect(login)
  }

  const { nonce, browserSecret, state } = newDiscordState(scopedReturn)
  const url = new URL('https://discord.com/oauth2/authorize')
  url.search = new URLSearchParams({
    client_id: process.env.DISCORD_CLIENT_ID!,
    redirect_uri: redirectUri(origin),
    response_type: 'code',
    scope: 'identify guilds.join',
    state,
  }).toString()
  const res = redirect(url)
  res.cookies.set(stateCookieName(nonce, origin), browserSecret, stateCookieOptions(origin))
  return res
}
