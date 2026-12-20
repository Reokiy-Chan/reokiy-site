import { NextRequest, NextResponse } from 'next/server'
import { createSessionToken, getAdminSecret, SESSION_COOKIE_NAME, SESSION_COOKIE_MAX_AGE, SETUP_COOKIE_MAX_AGE } from '@/app/lib/auth'
import { resolveLogin, touchLastLogin, type AdminUser } from '@/app/lib/users'
import { appendAudit } from '@/app/lib/audit'
import { getCount, hit, clear } from '@/app/lib/ratelimit'
import { recordThreat } from '@/app/lib/events'
import { geoFromHeaders } from '@/app/lib/geo'
import { pseudonymizeIp } from '@/app/lib/data'
import { getTrueClientIp } from '@/app/lib/settings'

export const runtime = 'nodejs'

const COOKIE_NAME = SESSION_COOKIE_NAME
// Brute-force limits: failures per account and per IP inside a 15 minute window
const WINDOW_SEC = 15 * 60
const MAX_FAILS_USER = 5
const MAX_FAILS_IP = 20

function sessionCookie(user: AdminUser, secret: string): string {
  return createSessionToken({
    uid: user.id, u: user.username,
    r: user.isRoot ? 'root' : 'user',
    p: user.isRoot ? 'all' : user.permissions,
  }, secret)
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as { username?: string; password?: string; securityKey?: string; method?: 'password' | 'key' }
    const method = body.method === 'key' ? 'key' : 'password'
    // Default username to 'root' so the old single-field flow keeps working
    const username = String(body.username ?? 'root').trim().toLowerCase().slice(0, 64)
    const credential = String((method === 'key' ? body.securityKey : body.password) ?? '').slice(0, 256)

    if (!credential) return NextResponse.json({ error: 'Missing credentials' }, { status: 400 })

    const ip = getTrueClientIp(request.headers) || 'unknown'
    const userKey = `login:u:${username}`, ipKey = `login:ip:${ip}`
    const [userFails, ipFails] = await Promise.all([getCount(userKey), getCount(ipKey)])
    if (userFails >= MAX_FAILS_USER || ipFails >= MAX_FAILS_IP) {
      appendAudit({ action: 'login.locked', actorId: 'unknown', actorName: 'unknown', actorUsername: username, detail: `ip ${pseudonymizeIp(ip) ?? 'unknown'}` }).catch(() => {})
      recordThreat(pseudonymizeIp(ip) ?? 'unknown', 'failed admin logins', geoFromHeaders(request.headers)).catch(() => {})
      return NextResponse.json({ error: 'Too many attempts. Try again in 15 minutes.' }, { status: 429 })
    }

    const secret = getAdminSecret()
    const result = await resolveLogin(username, credential, method)

    if (!result.ok) {
      await Promise.all([hit(userKey, WINDOW_SEC), hit(ipKey, WINDOW_SEC)])
      await new Promise(r => setTimeout(r, 800))
      appendAudit({ action: 'login.fail', actorId: 'unknown', actorName: 'unknown', actorUsername: username, detail: result.error }).catch(() => {})
      // One generic message so the response never tells which usernames exist
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 })
    }
    await clear(userKey)

    // First-time setup: issue a short-lived setup token, tell client to show modal
    if (result.kind === 'setup') {
      const token = createSessionToken({
        uid: result.user.id, u: result.user.username,
        r: 'user', p: result.user.permissions, setup: true,
      }, secret)
      const response = NextResponse.json({ ok: true, needsSetup: true, name: result.user.name })
      response.cookies.set(COOKIE_NAME, token, {
        httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production',
        maxAge: SETUP_COOKIE_MAX_AGE, path: '/',
      })
      return response
    }

    await touchLastLogin(result.user.id)
    appendAudit({ action: 'login.success', actorId: result.user.id, actorName: result.user.name, actorUsername: result.user.username }).catch(() => {})
    const response = NextResponse.json({ ok: true })
    response.cookies.set(COOKIE_NAME, sessionCookie(result.user, secret), {
      httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production',
      maxAge: SESSION_COOKIE_MAX_AGE, path: '/',
    })
    return response
  } catch (e) {
    console.error('[admin/auth]', (e as Error).message)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true })
  response.cookies.set(COOKIE_NAME, '', { maxAge: 0, path: '/' })
  return response
}
