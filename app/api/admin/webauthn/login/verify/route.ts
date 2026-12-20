import { NextRequest, NextResponse } from 'next/server'
import { createSessionToken, getAdminSecret, SESSION_COOKIE_NAME, SESSION_COOKIE_MAX_AGE } from '@/app/lib/auth'
import { getUser, ensureRoot, updateUser } from '@/app/lib/users'
import { verifyAuthenticationResponse } from '@simplewebauthn/server'
import type { AuthenticatorTransportFuture } from '@simplewebauthn/server'
import { consumeChallenge, getRpConfig } from '@/app/lib/webauthn'
import { appendAudit } from '@/app/lib/audit'
import { getCount, hit, clear } from '@/app/lib/ratelimit'
import { getTrueClientIp } from '@/app/lib/settings'

export const runtime = 'nodejs'

const COOKIE_NAME = SESSION_COOKIE_NAME
const COOKIE_MAX_AGE = SESSION_COOKIE_MAX_AGE
// Same budget as the password login: failures per account / IP in 15 minutes
const WINDOW_SEC = 15 * 60
const MAX_FAILS_USER = 5
const MAX_FAILS_IP = 20

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}))
  const { _token, id, rawId, response, authenticatorAttachment, clientExtensionResults, type } = body

  if (!_token || typeof _token !== 'string') {
    return NextResponse.json({ error: 'Missing token' }, { status: 400 })
  }

  const ip = getTrueClientIp(req.headers) || 'unknown'
  const ipKey = `login:ip:${ip}`
  if ((await getCount(ipKey)) >= MAX_FAILS_IP) {
    return NextResponse.json({ error: 'Too many attempts. Try again in 15 minutes.' }, { status: 429 })
  }

  const stored = await consumeChallenge(_token)
  if (!stored) {
    return NextResponse.json({ error: 'Invalid or expired challenge' }, { status: 400 })
  }

  // One generic failure for every reason (decoy challenge, unknown key, bad signature, suspended...), counted and audited like a wrong password
  const decoy = stored.meta?.startsWith('!decoy:') ? stored.meta.slice(7) : null
  const user = decoy || !stored.meta ? null : stored.meta === 'root' ? await ensureRoot() : await getUser(stored.meta)
  const label = user?.username ?? decoy ?? 'unknown'
  const userKey = `login:u:${label}`
  const refuse = async (why: string) => {
    await Promise.all([hit(userKey, WINDOW_SEC), hit(ipKey, WINDOW_SEC)])
    await new Promise(r => setTimeout(r, 800))
    appendAudit({ action: 'login.fail', actorId: 'unknown', actorName: 'unknown', actorUsername: label, detail: `security key: ${why}` }).catch(() => {})
    return NextResponse.json({ error: 'Verification failed' }, { status: 401 })
  }
  if ((await getCount(userKey)) >= MAX_FAILS_USER) {
    return NextResponse.json({ error: 'Too many attempts. Try again in 15 minutes.' }, { status: 429 })
  }

  if (!user) return refuse('no such user or key')
  const credential = user.webauthnCredentials?.find(c => c.id === id)
  if (!credential) return refuse('unknown credential')

  const { rpID, origin } = getRpConfig()

  let verification
  try {
    verification = await verifyAuthenticationResponse({
      response: { id, rawId, response, authenticatorAttachment, clientExtensionResults, type },
      expectedChallenge: stored.challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      credential: {
        id: credential.id,
        publicKey: Buffer.from(credential.publicKey, 'base64url'),
        counter: credential.counter ?? 0,
        transports: credential.transports as AuthenticatorTransportFuture[] | undefined,
      },
    })
  } catch {
    return refuse('bad assertion')
  }

  if (!verification.verified || user.suspended || user.pendingSetup) return refuse('not verified')
  await clear(userKey)
  appendAudit({ action: 'login.success', actorId: user.id, actorName: user.name, actorUsername: user.username, detail: 'security key' }).catch(() => {})

  if (user.webauthnCredentials) {
    const updatedCreds = user.webauthnCredentials.map(c =>
      c.id === id ? { ...c, counter: verification.authenticationInfo.newCounter } : c
    )
    await updateUser(user.id, { webauthnCredentials: updatedCreds })
  }

  const secret = getAdminSecret()
  const token = createSessionToken({
    uid: user.id, u: user.username, r: user.isRoot ? 'root' : 'user',
    p: user.isRoot ? 'all' : user.permissions,
  }, secret)

  const responseJson = NextResponse.json({ ok: true })
  responseJson.cookies.set(COOKIE_NAME, token, {
    httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production',
    maxAge: COOKIE_MAX_AGE, path: '/',
  })
  return responseJson
}
