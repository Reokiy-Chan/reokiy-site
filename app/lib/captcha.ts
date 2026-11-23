import { createHmac, timingSafeEqual } from 'crypto'
import type { NextRequest } from 'next/server'

// Proof that this browser passed Cloudflare Turnstile: "<expiry ms>.<hmac>", signed with the Turnstile secret.
export const HUMAN_COOKIE = 'cf_verified'
export const HUMAN_MAX_AGE = 60 * 60 * 6 // 6 hours

const key = () => process.env.CF_TURNSTILE_SECRET_KEY
const sign = (exp: string, k: string) => createHmac('sha256', k).update(`human:${exp}`).digest('hex')

export function makeHumanCookie(): string | null {
  const k = key()
  if (!k) return null
  const exp = String(Date.now() + HUMAN_MAX_AGE * 1000)
  return `${exp}.${sign(exp, k)}`
}

export function isHuman(req: NextRequest): boolean {
  const k = key()
  const v = req.cookies.get(HUMAN_COOKIE)?.value
  if (!k || !v) return false
  const [exp, sig] = v.split('.')
  if (!exp || !sig || Number(exp) < Date.now()) return false
  const a = Buffer.from(sig), b = Buffer.from(sign(exp, k))
  return a.length === b.length && timingSafeEqual(a, b)
}

/** In attack mode (and with Turnstile configured), public write endpoints demand the signed cookie. */
export function captchaRequired(req: NextRequest, attackMode: boolean): boolean {
  return attackMode && !!key() && !isHuman(req)
}
