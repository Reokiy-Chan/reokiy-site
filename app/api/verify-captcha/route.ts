import { NextRequest, NextResponse } from 'next/server'
import { HUMAN_COOKIE, HUMAN_MAX_AGE, makeHumanCookie } from '@/app/lib/captcha'
import { getTrueClientIp } from '@/app/lib/settings'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CF_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

// The cookie is only ever handed out after Cloudflare confirms the token, and it is signed (see lib/captcha).
export async function POST(req: NextRequest) {
  try {
    const { token } = await req.json() as { token?: string }
    if (!token || typeof token !== 'string') return NextResponse.json({ error: 'No token' }, { status: 400 })

    const secret = process.env.CF_TURNSTILE_SECRET_KEY
    if (!secret) {
      // Turnstile not configured: nothing to verify and nothing is enforced either (see captchaRequired)
      return NextResponse.json({ ok: true, bypass: true })
    }

    const ip = getTrueClientIp(req.headers)
    const formData = new FormData()
    formData.append('secret', secret)
    formData.append('response', token)
    if (ip) formData.append('remoteip', ip)

    const cfRes = await fetch(CF_VERIFY_URL, { method: 'POST', body: formData, signal: AbortSignal.timeout(5000) })
    const cfData = await cfRes.json() as { success: boolean }
    if (!cfData.success) return NextResponse.json({ error: 'CAPTCHA verification failed' }, { status: 403 })

    const res = NextResponse.json({ ok: true })
    res.cookies.set(HUMAN_COOKIE, makeHumanCookie()!, {
      httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production',
      maxAge: HUMAN_MAX_AGE, path: '/',
    })
    return res
  } catch (err) {
    console.error('verify-captcha error:', err)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
