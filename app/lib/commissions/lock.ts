import { store } from './store'

/** runs f while holding a named lock; waits up to about 2 s for it */
export async function withLock<T>(name: string, f: () => Promise<T>, ttlSec = 10): Promise<T> {
  for (let i = 0; i < 100; i++) {
    const release = await store.lock(name, ttlSec)
    if (release) { try { return await f() } finally { await release() } }
    await new Promise((r) => setTimeout(r, 20))
  }
  throw new Error('busy, try again')
}
