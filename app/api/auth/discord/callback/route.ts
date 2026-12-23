import { NextRequest, NextResponse } from 'next/server'
import { safeReturnTo } from '@/app/lib/commissions/session'
import { originOf, discordConfigured, redirectUri, unpackState, matchesDiscordState, stateCookieName, stateCookieOptions, setClientCookie, withAuthError, type AuthErr } from '@/app/lib/commissions/discord'

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code')
  const origin = originOf(req)
  const state = unpackState(req.nextUrl.searchParams.get('state'))
  const cookie = state ? stateCookieName(state.nonce, origin) : null
  const bound = state && cookie && matchesDiscordState(state, req.cookies.get(cookie)?.value)
  const redirect = (to: string) => NextResponse.redirect(to.startsWith('/') ? new URL(to, origin) : new URL(to), { headers: { 'Cache-Control': 'no-store' } })
  const clearState = (res: NextResponse) => {
    if (cookie) res.cookies.set(cookie, '', { ...stateCookieOptions(origin), maxAge: 0 })
  }
  const back = (err: AuthErr) => {
    const res = redirect(withAuthError(safeReturnTo(state?.returnTo), err))
    clearState(res)
    return res
  }
  if (!discordConfigured()) return back('config')
  if (!bound || !state) return back('state')
  if (req.nextUrl.searchParams.get('error')) return back('denied') // they pressed cancel on Discord
  if (!code) return back('state')

  const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.DISCORD_CLIENT_ID!,
      client_secret: process.env.DISCORD_CLIENT_SECRET!,
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri(origin),
    }),
  }).catch(() => null)
  if (!tokenRes?.ok) {
    console.error('[discord] token exchange failed', tokenRes?.status, '(is this redirect URL registered exactly? ' + redirectUri(origin) + ')')
    return back('failed')
  }
  const { access_token } = (await tokenRes.json()) as { access_token: string }
  const meRes = await fetch('https://discord.com/api/users/@me', { headers: { Authorization: `Bearer ${access_token}` } }).catch(() => null)
  if (!meRes?.ok) return back('failed')
  const me = (await meRes.json()) as { id: string; username: string; global_name?: string | null; avatar: string | null }

  const guild = process.env.DISCORD_GUILD_ID
  const bot = process.env.DISCORD_BOT_TOKEN
  if (guild && bot) {
    await fetch(`https://discord.com/api/guilds/${guild}/members/${me.id}`, {
      method: 'PUT',
      headers: { Authorization: `Bot ${bot}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ access_token }),
    }).catch((e) => console.error('[commissions] guild join failed', e))
  } else {
    console.warn('[commissions] no DISCORD_BOT_TOKEN/DISCORD_GUILD_ID: guild join skipped')
  }

  const res = redirect(safeReturnTo(state.returnTo))
  setClientCookie(res, { id: me.id, name: me.global_name || me.username, avatar: me.avatar }, origin)
  clearState(res)
  return res
}
