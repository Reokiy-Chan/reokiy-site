import { NextRequest } from 'next/server'
import { listRaffles, toPublicRaffle } from '@/app/lib/raffles'
import { getTrueClientIp } from '@/app/lib/settings'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Public SSE: every open tab used to read the raffles from the store every 4 s. Now one read per instance per tick feeds all of them
// (shared cache), connections are capped per IP and in total, and each one is recycled after a few minutes (EventSource reconnects by itself).
// The counters are per server instance (in memory), which is what bounds the load that instance can put on Redis.
const TICK_MS = 4000
const MAX_PER_IP = 4
const MAX_TOTAL = 300
const MAX_LIFETIME_MS = 5 * 60_000

type Snapshot = { active: unknown[]; ended: unknown[] }
let cache: { at: number; value: Promise<Snapshot> } | null = null
const perIp = new Map<string, number>()
let total = 0

function snapshot(): Promise<Snapshot> {
  const now = Date.now()
  if (cache && now - cache.at < TICK_MS - 250) return cache.value
  const value = (async () => {
    try {
      const all = (await listRaffles()).map(toPublicRaffle)
      const t = new Date()
      return {
        active: all.filter(r => r.status === 'active' && (!r.endsAt || new Date(r.endsAt) > t)),
        ended: all.filter(r => r.status === 'ended' || (r.endsAt && new Date(r.endsAt) <= t)),
      }
    } catch {
      return { active: [], ended: [] }
    }
  })()
  cache = { at: now, value }
  return value
}

export async function GET(req: NextRequest) {
  const ip = getTrueClientIp(req.headers) || 'unknown'
  if (total >= MAX_TOTAL || (perIp.get(ip) ?? 0) >= MAX_PER_IP) {
    return new Response('Too many connections', { status: 429, headers: { 'Retry-After': '30' } })
  }
  total++
  perIp.set(ip, (perIp.get(ip) ?? 0) + 1)

  const encoder = new TextEncoder()
  let release = () => {}

  const stream = new ReadableStream({
    start(controller) {
      let open = true
      const send = (data: unknown) => {
        try { controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`)) } catch {}
      }

      const tick = async () => {
        const s = await snapshot()
        if (open) send({ ...s, ts: Date.now() })
      }

      const interval = setInterval(tick, TICK_MS)
      const timer = setTimeout(() => release(), MAX_LIFETIME_MS)
      release = () => {
        if (!open) return
        open = false
        clearInterval(interval)
        clearTimeout(timer)
        total = Math.max(0, total - 1)
        const n = (perIp.get(ip) ?? 1) - 1
        if (n <= 0) perIp.delete(ip); else perIp.set(ip, n)
        try { controller.close() } catch {}
      }
      req.signal.addEventListener('abort', () => release())
      tick()
    },
    cancel() { release() },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  })
}
