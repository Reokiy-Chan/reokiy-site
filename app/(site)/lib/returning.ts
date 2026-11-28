// Coming back from Discord is a full page load (OAuth is a navigation). The intro (age gate, loader, her arrival)
// already played before you left, so it must not play a second time: sign-in marks the tab, the next load consumes it.
const KEY = 'rk-returning'

export function markReturning() {
  try { sessionStorage.setItem(KEY, String(Date.now())) } catch {}
}

/** True once per sign-in, only if the mark is fresh (you really just came back, not a stale flag from an abandoned attempt). */
let seen: boolean | null = null // effects can run twice in dev: answer the same both times
export function consumeReturning(): boolean {
  if (seen !== null) return seen
  try {
    const t = +(sessionStorage.getItem(KEY) ?? 0)
    sessionStorage.removeItem(KEY)
    return (seen = t > 0 && Date.now() - t < 10 * 60_000)
  } catch { return (seen = false) }
}
