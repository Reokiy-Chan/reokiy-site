// The order can only be sent after the terms countdown has elapsed. The TOS page marks it here (this device, 30 days); the send step checks it.
const KEY = 'rk-tos-read-v4'
const TTL = 30 * 24 * 3600 * 1000
export function markTermsRead(): void {
  try { localStorage.setItem(KEY, String(Date.now())) } catch {}
}
export function termsRead(): boolean {
  try { return Date.now() - Number(localStorage.getItem(KEY) ?? 0) < TTL } catch { return false }
}
