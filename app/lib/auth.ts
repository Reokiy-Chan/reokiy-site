import { createHash, createHmac, timingSafeEqual } from 'crypto'
import { cookies } from 'next/headers'
import type { NextRequest } from 'next/server'
import bcrypt from 'bcryptjs'


export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 12)
}

/**
 * Verifica una contraseña contra un hash que puede ser bcrypt ($2a$/$2b$)
 * o el antiguo SHA-256 con salt fijo. En caso de éxito con hash legacy,
 * la función devuelve `true` pero el llamador debe actualizar el hash.
 */
export async function verifyPassword(plain: string, hash: string): Promise<{ ok: boolean; needsUpgrade: boolean }> {
  if (hash.startsWith('$2')) {
    const ok = await bcrypt.compare(plain, hash)
    return { ok, needsUpgrade: false }
  }
  // Hash antiguo: SHA-256 con salt fijo 'reokiy_salt'
  const oldHash = createHash('sha256').update(plain + 'reokiy_salt').digest('hex')
  const a = Buffer.from(oldHash), b = Buffer.from(hash)
  const ok = a.length === b.length && timingSafeEqual(a, b)
  return { ok, needsUpgrade: ok }
}

// ─── Signing secret ───────────────────────────────────────────────────────────
// No fallback on purpose: the repo is public, so any default would let anyone forge a root session.

export const MIN_SECRET_LENGTH = 32

export function getAdminSecret(): string {
  const s = process.env.ADMIN_SECRET
  if (!s || s.length < MIN_SECRET_LENGTH) throw new Error(`ADMIN_SECRET is missing or shorter than ${MIN_SECRET_LENGTH} chars`)
  if (s === process.env.ROOT_PASSWORD || s === process.env.ADMIN_PASSWORD) throw new Error('ADMIN_SECRET must not equal the root password')
  return s
}

function verifyToken(token: string, secret: string): boolean {
  try {
    const [payloadB64, sig] = token.split('.')
    if (!payloadB64 || !sig) return false
    const expectedSig = createHmac('sha256', secret).update(payloadB64).digest('hex')
    const a = Buffer.from(sig)
    const b = Buffer.from(expectedSig)
    if (a.length !== b.length) return false
    return timingSafeEqual(a, b)
  } catch {
    return false
  }
}

// ─── Identity tokens ──────────────────────────────────────────────────────────

export interface SessionPayload {
  uid: string                 // user id ('root' for the owner)
  u: string                   // username
  r: 'root' | 'user'          // role
  p: string[] | 'all'         // permitted sections
  setup?: boolean             // limited token used only to finish first-time setup
  iat: number                 // issued-at (ms)
}

export const SESSION_TTL_MS = 12 * 60 * 60 * 1000
export const SETUP_TTL_MS = 10 * 60 * 1000
/** Cookie options for a full session (the cookie dies with the token). */
export const SESSION_COOKIE_MAX_AGE = SESSION_TTL_MS / 1000
export const SETUP_COOKIE_MAX_AGE = SETUP_TTL_MS / 1000

export function createSessionToken(payload: Omit<SessionPayload, 'iat'>, secret: string): string {
  const full: SessionPayload = { ...payload, iat: Date.now() }
  const payloadB64 = Buffer.from(JSON.stringify(full)).toString('base64url')
  const sig = createHmac('sha256', secret).update(payloadB64).digest('hex')
  return `${payloadB64}.${sig}`
}

function readSessionToken(token: string | undefined, secret: string): SessionPayload | null {
  if (!token) return null
  if (!verifyToken(token, secret)) return null
  try {
    const [payloadB64] = token.split('.')
    const data = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8')) as SessionPayload
    if (!data.uid || !data.u || !data.r || typeof data.iat !== 'number') return null
    const age = Date.now() - data.iat
    if (age < -60_000 || age > (data.setup ? SETUP_TTL_MS : SESSION_TTL_MS)) return null
    return data
  } catch {
    return null
  }
}

// Different cookie name per environment so dev and production sessions never collide
export const SESSION_COOKIE_NAME = process.env.NODE_ENV === 'development' ? 'admin_session_dev' : 'admin_session'

/**
 * Reads the session cookie and re-checks it against the stored user on every call,
 * so suspending, deleting, demoting or resetting a user ends their sessions at once.
 * Role and permissions always come from the store, never from the token.
 */
export async function getSession(req?: NextRequest): Promise<SessionPayload | null> {
  let token: string | undefined
  if (req) {
    token = req.headers.get('cookie')?.split(';').map(c => c.trim())
      .find(c => c.startsWith(`${SESSION_COOKIE_NAME}=`))?.slice(`${SESSION_COOKIE_NAME}=`.length)
  } else {
    token = (await cookies()).get(SESSION_COOKIE_NAME)?.value
  }
  let secret: string
  try { secret = getAdminSecret() } catch (e) { console.error('[auth]', (e as Error).message); return null }
  const s = readSessionToken(token, secret)
  if (!s) return null

  const { getUser, ensureRoot } = await import('./users')
  const user = s.uid === 'root' ? await ensureRoot() : await getUser(s.uid)
  if (!user || user.suspended) return null
  if (user.sessionsValidAfter && s.iat < user.sessionsValidAfter) return null
  // A setup token only works while setup is pending; a full session only once it is done.
  if (!!s.setup !== !!user.pendingSetup) return null
  return {
    ...s,
    u: user.username,
    r: user.isRoot ? 'root' : 'user',
    p: user.isRoot ? 'all' : user.permissions,
  }
}

export async function validateSession(req?: NextRequest): Promise<boolean> {
  return !!(await getSession(req))
}
