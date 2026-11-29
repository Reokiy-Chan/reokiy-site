'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { SECTIONS } from '@/app/lib/sections'

const SID_KEY = 'rk-sid'
const SENT_KEY = 'rk-sent'
const SESSION_GAP = 30 * 60_000

function ss(): Storage | null {
  try { return window.sessionStorage } catch { return null }
}

/** Current session id: renewed after 30 min of silence; `last` is refreshed on every call. */
function touchSession(): string {
  const now = Date.now()
  const store = ss()
  let sid: { id: string; last: number } | null = null
  try { sid = JSON.parse(store?.getItem(SID_KEY) ?? 'null') } catch {}
  if (!sid || typeof sid.id !== 'string' || now - sid.last > SESSION_GAP) sid = { id: crypto.randomUUID(), last: now }
  else sid.last = now
  try { store?.setItem(SID_KEY, JSON.stringify(sid)) } catch {}
  return sid.id
}

function readSent(): string[] {
  try { const a = JSON.parse(ss()?.getItem(SENT_KEY) ?? '[]'); return Array.isArray(a) ? a : [] } catch { return [] }
}

/** True the first time a key is marked in this tab's storage. */
function markOnce(key: string): boolean {
  const sent = readSent()
  if (sent.includes(key)) return false
  sent.push(key)
  try { ss()?.setItem(SENT_KEY, JSON.stringify(sent.slice(-200))) } catch {}
  return true
}

// Set once the server answers 204: stats are switched off, stop sending until reload.
let statsOff = false

function beacon(body: Record<string, unknown>) {
  if (statsOff) return
  navigator.sendBeacon('/api/tracking', JSON.stringify(body))
}

function post(body: Record<string, unknown>, keepalive = false) {
  if (statsOff) return
  fetch('/api/tracking', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    keepalive,
  }).then(r => { if (r.status === 204) statsOff = true }).catch(() => {})
}

export default function TrackingBeacon() {
  const pathname = usePathname()
  const lastTracked = useRef('')
  const pageStartRef = useRef(0)
  const sectionRef = useRef<string | undefined>(undefined)

  // Page view: only while the tab is visible, once per (session, path)
  useEffect(() => {
    if (pathname.startsWith('/admin')) return

    const send = () => {
      // Send duration for previous page
      if (lastTracked.current && lastTracked.current !== pathname) {
        const duration = Math.round((Date.now() - pageStartRef.current) / 1000)
        if (duration > 2) {
          beacon({
            type: 'duration', page: lastTracked.current, sessionId: touchSession(), duration,
          })
        }
      }
      lastTracked.current = pathname
      pageStartRef.current = Date.now()
      const sessionId = touchSession()
      if (!markOnce(`${sessionId}|${pathname}`)) return
      post({ type: 'pageview', page: pathname, referrer: document.referrer, sessionId })
    }

    if (document.visibilityState === 'visible') { send(); return }
    const onVis = () => {
      if (document.visibilityState !== 'visible') return
      document.removeEventListener('visibilitychange', onVis)
      send()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [pathname])

  // Section tracking, home page only
  useEffect(() => {
    if (pathname !== '/') { sectionRef.current = undefined; return }
    // Sections are up to ~7 viewports tall, so a 0.5 area threshold can never fire for them.
    // Instead watch a thin band at the viewport centre: the section under it is the one being read.
    const inBand = new Set<string>()
    const io = new IntersectionObserver(entries => {
      for (const e of entries) {
        const id = e.target.id
        if (e.isIntersecting) {
          inBand.add(id)
          sectionRef.current = id
          const sessionId = touchSession()
          if (markOnce(`${sessionId}|sec|${id}`)) post({ type: 'section', section: id, sessionId })
        } else {
          inBand.delete(id)
          if (sectionRef.current === id) sectionRef.current = [...inBand].pop()
        }
      }
    }, { rootMargin: '-45% 0px -45% 0px', threshold: 0 })
    const watched = new Set<string>()
    const attach = () => {
      for (const id of SECTIONS) {
        if (watched.has(id)) continue
        const el = document.getElementById(id)
        if (el) { watched.add(id); io.observe(el) }
      }
      return watched.size === SECTIONS.length
    }
    let tries = 0
    const poll = attach() ? undefined : setInterval(() => { if (attach() || ++tries > 20) clearInterval(poll) }, 500)
    return () => { if (poll) clearInterval(poll); io.disconnect() }
  }, [pathname])

  // Send duration on page hide
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && lastTracked.current) {
        const duration = Math.round((Date.now() - pageStartRef.current) / 1000)
        if (duration > 2) {
          beacon({
            type: 'duration', page: lastTracked.current, sessionId: touchSession(), duration,
          })
        }
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [])

  // Presence heartbeat: lets the admin live map show connects/disconnects
  useEffect(() => {
    const beat = () => {
      if (!lastTracked.current || document.visibilityState === 'hidden') return
      post({ type: 'heartbeat', page: lastTracked.current, sessionId: touchSession(), section: sectionRef.current }, true)
    }
    const id = setInterval(beat, 15_000)

    // Heartbeat immediately when the tab becomes visible again
    const onVisible = () => { if (document.visibilityState === 'visible') beat() }
    document.addEventListener('visibilitychange', onVisible)

    // Explicit disconnect on page unload
    const onLeave = () => {
      if (lastTracked.current) {
        beacon({
          type: 'leave', page: lastTracked.current, sessionId: touchSession(),
        })
      }
    }
    window.addEventListener('pagehide', onLeave)

    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('pagehide', onLeave)
    }
  }, [])

  return null
}
