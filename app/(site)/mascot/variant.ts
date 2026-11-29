// Intro variants: a different act each visit. pickVariant(key, n) = random in [0, n), never the value stored last time.
// Test override: ?var=gate:1,glass:2,loader:3,hero:0 forces indices (nothing stored).
const memo = new Map<string, number>() // one pick per key per page load (StrictMode / double effects never re-roll)

export function forced(key: string): number | null {
  try {
    const v = new URLSearchParams(location.search).get('var')
    for (const part of v?.split(',') ?? []) {
      const [k, i] = part.split(':')
      if (k === key && /^\d+$/.test(i)) return +i
    }
  } catch {}
  return null
}

export function pickVariant(key: string, n: number): number {
  const hit = memo.get(key)
  if (hit !== undefined) return hit
  const f = forced(key)
  if (f !== null) {
    const v = f % n
    memo.set(key, v)
    return v
  }
  let last = -1
  try { last = +(localStorage.getItem('rk-var-' + key) ?? -1) } catch {}
  let v = Math.floor(Math.random() * n)
  if (n > 1 && v === last) v = (v + 1 + Math.floor(Math.random() * (n - 1))) % n
  try { localStorage.setItem('rk-var-' + key, String(v)) } catch {}
  memo.set(key, v)
  return v
}
