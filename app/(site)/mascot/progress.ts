// Load progress of the shared 3D mascot. 'off' = no 3D this visit (mobile, no WebGL, kill switch, failed load).
// `reduced` = prefers-reduced-motion: 3D still runs (calm), but the intro acts fall back to the plain flow.
export type MascotLoad = { state: 'pending' | 'loading' | 'ready' | 'off'; pct: number; reduced: boolean } // pct 0..100

let load: MascotLoad = { state: 'pending', pct: 0, reduced: false }
const subs = new Set<(l: MascotLoad) => void>()

if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as { __mascotLoad?: () => MascotLoad }).__mascotLoad = () => load

export function getLoad(): MascotLoad {
  return load
}

export function setLoad(next: Partial<MascotLoad>): void {
  const merged = { ...load, ...next }
  if (merged.state === load.state && merged.pct === load.pct && merged.reduced === load.reduced) return
  load = merged
  subs.forEach((cb) => cb(load))
}

export function onLoad(cb: (l: MascotLoad) => void): () => void {
  subs.add(cb)
  return () => {
    subs.delete(cb)
  }
}
