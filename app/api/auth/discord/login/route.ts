import { NextRequest, NextResponse } from 'next/server'
import { safeReturnTo } from '@/app/lib/commissions/session'
import { DISCORD_STATE_COOKIE, originOf, devLogin, discordConfigured, packState, redirectUri, setClientCookie, stateCookieOptions, withAuthError } from '@/app/lib/commissions/discord'

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams
  const returnTo = safeReturnTo(q.get('returnTo'))
  const dest = (p: string) => (p.startsWith('/') ? new URL(p, originOf(req)) : new URL(p))

  if (!discordConfigured()) {
    if (devLogin()) {
      const as = q.get('as')
      const res = NextResponse.redirect(dest(returnTo))
      setClientCookie(res, { id: as ?? 'dev-client', name: q.get('name') ?? as ?? 'mochi.vr', avatar: null })
      return res
    }
    console.warn('[discord] DISCORD_CLIENT_ID / DISCORD_CLIENT_SECRET / CLIENT_SESSION_SECRET are not set: sign in is unavailable')
    return NextResponse.redirect(dest(withAuthError(returnTo, 'config')))
  }

  const state = packState(crypto.randomUUID(), returnTo)
  const url = new URL('https://discord.com/oauth2/authorize')
  url.search = new URLSearchParams({
    client_id: process.env.DISCORD_CLIENT_ID!,
    redirect_uri: redirectUri(originOf(req)),
    response_type: 'code',
    scope: 'identify guilds.join',
    state,
  }).toString()
  const res = NextResponse.redirect(url)
  res.cookies.set(DISCORD_STATE_COOKIE, JSON.stringify({ state, returnTo }), stateCookieOptions())
  return res
}
