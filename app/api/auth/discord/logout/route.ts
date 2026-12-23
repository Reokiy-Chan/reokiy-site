import { NextRequest, NextResponse } from 'next/server'
import { safeReturnTo, CLIENT_COOKIE, clientCookieOptions } from '@/app/lib/commissions/session'
import { originOf } from '@/app/lib/commissions/discord'

export async function GET(req: NextRequest) {
  const rt = safeReturnTo(req.nextUrl.searchParams.get('returnTo'))
  const res = NextResponse.redirect(rt.startsWith('/') ? new URL(rt, originOf(req)) : new URL(rt))
  res.cookies.set(CLIENT_COOKIE, '', { ...clientCookieOptions(originOf(req)), maxAge: 0 })
  return res
}

/** In-place sign-out (the site fetches this, no navigation): just clears the cookie. */
export async function POST(req: NextRequest) {
  const res = new NextResponse(null, { status: 204 })
  res.cookies.set(CLIENT_COOKIE, '', { ...clientCookieOptions(originOf(req)), maxAge: 0 })
  return res
}
