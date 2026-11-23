'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

/** Fetch on mount and every `ms` while the tab is visible; pauses when hidden, refetches on visible. */
export function usePoll<T>(url: string, ms: number): { data: T | null; error: boolean; refresh(): void } {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const alive = useRef(true)
  const inflight = useRef<AbortController | null>(null)
  const loop = useRef<() => void>(() => {})

  const load = useCallback(async () => {
    inflight.current?.abort()
    const ac = new AbortController()
    inflight.current = ac
    try {
      const res = await fetch(url, { cache: 'no-store', signal: ac.signal })
      if (!res.ok) throw new Error(String(res.status))
      const d = (await res.json()) as T
      if (alive.current && inflight.current === ac) { setData(d); setError(false) }
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return
      if (alive.current) setError(true)
    }
  }, [url])

  useEffect(() => {
    alive.current = true
    const stop = () => { if (timer.current) { clearTimeout(timer.current); timer.current = null } }
    const tick = async () => {
      stop()
      if (document.visibilityState !== 'visible') return
      await load()
      if (alive.current && document.visibilityState === 'visible') timer.current = setTimeout(tick, ms)
    }
    loop.current = tick
    const vis = () => { if (document.visibilityState === 'visible') tick(); else stop() }
    document.addEventListener('visibilitychange', vis)
    tick()
    return () => {
      alive.current = false
      stop()
      inflight.current?.abort()
      document.removeEventListener('visibilitychange', vis)
    }
  }, [load, ms])

  const refresh = useCallback(() => { loop.current() }, [])
  return { data, error, refresh }
}
