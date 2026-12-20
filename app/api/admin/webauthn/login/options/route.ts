import { NextRequest, NextResponse } from 'next/server'
import { createHmac } from 'node:crypto'
import { getUserByUsername, ensureRoot } from '@/app/lib/users'
import { generateAuthenticationOptions } from '@simplewebauthn/server'
import type { AuthenticatorTransportFuture } from '@simplewebauthn/server'
import { storeChallenge, getRpConfig } from '@/app/lib/webauthn'
import { getAdminSecret } from '@/app/lib/auth'
import { getCount, hit } from '@/app/lib/ratelimit'
import { getTrueClientIp } from '@/app/lib/settings'

export const runtime = 'nodejs'

// Same budget as the password login (app/api/admin/auth): failures per account / IP in 15 minutes, plus a cap on challenges asked per IP.
const WINDOW_SEC = 15 * 60
const MAX_FAILS_USER = 5
const MAX_FAILS_IP = 20
const MAX_OPTIONS_IP = 30

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({})) as { username?: string }
  const username = String(body.username ?? '').trim().toLowerCase().slice(0, 64)
  if (!username) return NextResponse.json({ error: 'Username required' }, { status: 400 })

  const ip = getTrueClientIp(req.headers) || 'unknown'
  const [userFails, ipFails, asked] = await Promise.all([getCount(`login:u:${username}`), getCount(`login:ip:${ip}`), hit(`wa:opts:${ip}`, WINDOW_SEC)])
  if (userFails >= MAX_FAILS_USER || ipFails >= MAX_FAILS_IP || asked > MAX_OPTIONS_IP) {
    return NextResponse.json({ error: 'Too many attempts. Try again in 15 minutes.' }, { status: 429 })
  }

  const user = username === 'root' ? await ensureRoot() : await getUserByUsername(username)
  const credentials = user?.webauthnCredentials ?? []
  const real = !!user && credentials.length > 0

  // Uniform answer: an unknown name or one without keys gets options for a made-up credential (stable per name), so the response
  // never says who exists or who has a key. The verify step then fails like any wrong key.
  const fakeId = createHmac('sha256', getAdminSecret()).update(`webauthn-decoy:${username}`).digest('base64url')
  const options = await generateAuthenticationOptions({
    rpID: getRpConfig().rpID,
    allowCredentials: real
      ? credentials.map(cred => ({ id: cred.id, transports: cred.transports as AuthenticatorTransportFuture[] | undefined }))
      : [{ id: fakeId }],
    // 'preferred': a key that can ask for a PIN or fingerprint does; keys that cannot are not refused here (verify decides what it accepts)
    userVerification: 'preferred',
  })

  const token = await storeChallenge(options.challenge, real ? user!.id : `!decoy:${username}`)
  return NextResponse.json({ ...options, _token: token })
}
