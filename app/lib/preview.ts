import { createHmac, timingSafeEqual } from 'crypto'

// Early access before the launch countdown ends: whoever knows COUNTDOWN_PASSWORD (server only, make it very long) gets a signed
// cookie and sees the real site. Without the variable there is no way in: the countdown is all there is.
export const PREVIEW_COOKIE = 'rk_preview'
export const PREVIEW_TTL = 12 * 3600 // seconds

const secret = () => process.env.ADMIN_SECRET || ''
const sign = (exp: string) => createHmac('sha256', 'preview:' + secret()).update(exp).digest('hex')

export const previewEnabled = () => !!process.env.COUNTDOWN_PASSWORD && !!secret()

export function checkPassword(given: string): boolean {
  const want = process.env.COUNTDOWN_PASSWORD
  if (!want || !secret()) return false
  // hashed first so the comparison takes the same time whatever the length
  const h = (s: string) => createHmac('sha256', 'cmp').update(s).digest()
  return timingSafeEqual(h(given), h(want))
}

export function makeToken(now = Date.now()): string {
  const exp = String(Math.floor(now / 1000) + PREVIEW_TTL)
  return `${exp}.${sign(exp)}`
}

export function validToken(tok: string | undefined, now = Date.now()): boolean {
  if (!tok || !secret()) return false
  const [exp, sig] = tok.split('.')
  if (!exp || !sig || !/^\d+$/.test(exp) || Number(exp) * 1000 < now) return false
  const a = Buffer.from(sig), b = Buffer.from(sign(exp))
  return a.length === b.length && timingSafeEqual(a, b)
}
