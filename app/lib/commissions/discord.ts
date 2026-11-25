import { NextResponse } from 'next/server'
import { signClient, clientSecret, clientCookieOptions, CLIENT_COOKIE } from './session'

export const DISCORD_STATE_COOKIE = 'rk_dstate'

export function setClientCookie(res: NextResponse, c: { id: string; name: string; avatar: string | null }) {
  res.cookies.set(CLIENT_COOKIE, signClient(c, clientSecret()), clientCookieOptions())
}

export const devLogin = () => !process.env.DISCORD_CLIENT_ID && process.env.NODE_ENV !== 'production'

export const redirectUri = (origin: string) => process.env.DISCORD_REDIRECT_URI ?? `${origin}/api/auth/discord/callback`
