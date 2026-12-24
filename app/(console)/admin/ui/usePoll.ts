'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

const NOW = /"now":(\d+),?/

/** Fetch on mount and every `ms` while the tab is visible; pauses when hidden, refetches on visible. */
export function usePoll<T>(url: string, ms: number, enabled = true): { data: T | null; error: boolean; status: number | null; refresh(): void } {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState(false)
  /** the HTTP status of the last failed answer (401 signed out, 403 not allowed), or null for a network failure / success */
  const [status, setStatus] = useState<number | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const alive = useRef(true)
  const inflight = useRef<AbortController | null>(null)
  const last = useRef<string | null>(null)
  const lastNow = useRef(0)
  const loop = useRef<() => void>(() => {})

  const load = useCallback(async () => {
    inflight.current?.abort()
    const ac = new AbortController()
    inflight.current = ac
    try {
      const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.any([ac.signal, AbortSignal.timeout(8000)]) })
      if (!res.ok) { if (alive.current && inflight.current === ac) { setStatus(res.status); setError(true) } return }
      const txt = await res.text()
      if (alive.current && inflight.current === ac) {
        // an unchanged answer keeps the same object: no re-render of the room (and of every module under it) every poll
        // (a server clock field alone counts as a change only once it has moved 30 s: countdowns still tick)
        const key = txt.replace(NOW, '')
        const now = Number(NOW.exec(txt)?.[1] ?? 0)
        if (key !== last.current || now - lastNow.current >= 30_000) { last.current = key; lastNow.current = now; setData(JSON.parse(txt) as T) }
        setError(false); setStatus(null)
      }
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return
      if (alive.current && inflight.current === ac) { setError(true); setStatus(null) }
    }
  }, [url])

  useEffect(() => {
    if (!enabled) return
    alive.current = true
    let generation = 0
    const stop = () => { generation++; if (timer.current) { clearTimeout(timer.current); timer.current = null } }
    const tick = async () => {
      stop()
      const current = generation
      if (document.visibilityState !== 'visible') return
      await load()
      if (alive.current && current === generation && document.visibilityState === 'visible') timer.current = setTimeout(tick, ms)
    }
    loop.current = tick
    const vis = () => { if (document.visibilityState === 'visible') tick(); else { stop(); inflight.current?.abort() } }
    document.addEventListener('visibilitychange', vis)
    tick()
    return () => {
      alive.current = false
      stop()
      inflight.current?.abort()
      loop.current = () => {}
      document.removeEventListener('visibilitychange', vis)
    }
  }, [load, ms, enabled])

  const refresh = useCallback(() => { loop.current() }, [])
  return { data, error, status, refresh }
}
