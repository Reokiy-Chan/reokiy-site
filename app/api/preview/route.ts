import { NextRequest, NextResponse } from 'next/server'
import { getTrueClientIp } from '@/app/lib/settings'
import { getCount, hit } from '@/app/lib/ratelimit'
import { PREVIEW_COOKIE, PREVIEW_TTL, checkPassword, makeToken, previewEnabled } from '@/app/lib/preview'

// early access during the countdown. Failed tries are braked per IP: 8 in 15 minutes.
const MAX = 8, WINDOW = 15 * 60

export async function POST(req: NextRequest) {
  if (!previewEnabled()) return NextResponse.json({ ok: false }, { status: 404 })
  const key = `preview:ip:${getTrueClientIp(req.headers)}`
  if ((await getCount(key).catch(() => 0)) >= MAX) return NextResponse.json({ ok: false, error: 'too many tries, wait a while' }, { status: 429 })
  const body = (await req.json().catch(() => null)) as { password?: unknown } | null
  if (typeof body?.password !== 'string' || body.password.length > 500 || !checkPassword(body.password)) {
    await hit(key, WINDOW).catch(() => {})
    return NextResponse.json({ ok: false, error: 'not that one' }, { status: 401 })
  }
  const res = NextResponse.json({ ok: true })
  res.cookies.set(PREVIEW_COOKIE, makeToken(), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: PREVIEW_TTL })
  return res
}
