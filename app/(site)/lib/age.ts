/** The +18 gate is skipped for this long after the visitor said yes. */
export const AGE_TTL = 30 * 60 * 1000

/** True while an acceptance timestamp (ms) is still fresh. */
export function ageFresh(t: number, now = Date.now()): boolean {
  return t > 0 && t <= now + 1000 && now - t < AGE_TTL
}
