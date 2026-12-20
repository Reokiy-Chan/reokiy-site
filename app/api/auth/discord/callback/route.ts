import { NextRequest, NextResponse } from 'next/server'
import { safeReturnTo } from '@/app/lib/commissions/session'
import { DISCORD_STATE_COOKIE, originOf, discordConfigured, redirectUri, unpackState, setClientCookie, withAuthError, type AuthErr } from '@/app/lib/commissions/discord'

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code')
  const state = req.nextUrl.searchParams.get('state')
  let saved: { state: string; returnTo: string } | null = null
  try { saved = JSON.parse(req.cookies.get(DISCORD_STATE_COOKIE)?.value ?? '') } catch {}
  // The state cookie (set on this browser when the flow started) is mandatory: a signed state alone is not bound to a browser (login CSRF).
  // The signed state is only used to know where to send the error back to.
  const errTo = saved?.returnTo ?? unpackState(state)?.returnTo
  const back = (err: AuthErr) => {
    const to = withAuthError(safeReturnTo(errTo), err)
    const res = NextResponse.redirect(to.startsWith('/') ? new URL(to, originOf(req)) : new URL(to))
    res.cookies.delete(DISCORD_STATE_COOKIE)
    return res
  }
  if (!discordConfigured()) return back('config')
  if (req.nextUrl.searchParams.get('error')) return back('denied') // they pressed cancel on Discord
  if (!code || !saved || saved.state !== state) return back('state')

  const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.DISCORD_CLIENT_ID!,
      client_secret: process.env.DISCORD_CLIENT_SECRET!,
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri(originOf(req)),
    }),
  }).catch(() => null)
  if (!tokenRes?.ok) {
    console.error('[discord] token exchange failed', tokenRes?.status, await tokenRes?.text().catch(() => ''), '(is this redirect URL registered exactly? ' + redirectUri(originOf(req)) + ')')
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

  const rt = safeReturnTo(saved.returnTo)
  const res = NextResponse.redirect(rt.startsWith('/') ? new URL(rt, originOf(req)) : new URL(rt))
  setClientCookie(res, { id: me.id, name: me.global_name || me.username, avatar: me.avatar })
  res.cookies.delete(DISCORD_STATE_COOKIE)
  return res
}
