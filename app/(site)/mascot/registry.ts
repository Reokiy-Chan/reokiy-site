// Module-level registry of mascot slots (the .m elements). No React context.
const map = new Map<string, HTMLElement>()
const listeners = new Set<() => void>()

/** Several sections reuse ids (two "cm"), so a clash gets a numeric suffix. */
export function registerSlot(id: string, el: HTMLElement): () => void {
  let key = id
  for (let n = 2; map.has(key); n++) key = `${id}#${n}`
  map.set(key, el)
  listeners.forEach((l) => l())
  return () => {
    if (map.get(key) === el) map.delete(key)
    listeners.forEach((l) => l())
  }
}

export function slots(): ReadonlyMap<string, HTMLElement> {
  return map
}

export function onSlotsChange(cb: () => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

// Dev only: lets the Playwright script register a temporary slot.
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as { __mascotRegister?: typeof registerSlot }).__mascotRegister = registerSlot
