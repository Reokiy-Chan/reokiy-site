import path from 'path'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs'
import { USE_KV, getRedis } from './redis'
import { dayKey } from './daily'

export type Platform = 'discord' | 'bluesky' | 'youtube' | 'x' | 'fansly'
export const MANUAL: readonly Platform[] = ['x', 'fansly']
/** Numbers with no API that the owner types in the console; not followers, so never part of the platform lists. */
export const EXTRA = ['hours', 'views'] as const
export type Metric = Platform | (typeof EXTRA)[number]

const AUTO_TIMEOUT = 8000
const DATA_DIR = process.env.VERCEL ? '/tmp' : path.join(/* turbopackIgnore: true */ process.cwd(), 'data')
const FILE = path.join(/* turbopackIgnore: true */ DATA_DIR, 'socials.json')
const kvKey = (p: Metric) => `reokiy:social:${p}`
const LAST_AUTO = 'reokiy:social:lastAuto'

export function configuredPlatforms(): Platform[] {
  const e = process.env
  const out: Platform[] = ['discord', 'bluesky']
  if (e.YOUTUBE_API_KEY && e.YOUTUBE_CHANNEL_ID) out.push('youtube')
  out.push('x', 'fansly')
  return out
}

// ─── Storage ──────────────────────────────────────────────────────────────────

type FileShape = Partial<Record<Metric, Record<string, number>>> & { _lastAuto?: number }

function fsRead(): FileShape {
  try {
    if (!existsSync(FILE)) return {}
    const v = JSON.parse(readFileSync(FILE, 'utf-8'))
    return v && typeof v === 'object' ? v : {}
  } catch { return {} }
}
function fsWrite(d: FileShape): void {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true })
  writeFileSync(FILE, JSON.stringify(d))
}

/** Bumped on every write so in-memory caches of the histories can drop themselves. */
export let socialsVersion = 0

async function writeToday(p: Metric, count: number): Promise<void> {
  socialsVersion++
  const day = dayKey()
  if (USE_KV) { await (await getRedis()).hset(kvKey(p), { [day]: count }); return }
  const d = fsRead()
  d[p] = { ...(d[p] ?? {}), [day]: count }
  fsWrite(d)
}

export async function readHistory(p: Metric): Promise<Record<string, number>> {
  const out: Record<string, number> = {}
  try {
    const raw: Record<string, unknown> = USE_KV
      ? (await (await getRedis()).hgetall(kvKey(p))) ?? {}
      : fsRead()[p] ?? {}
    for (const [k, v] of Object.entries(raw)) { const n = Number(v); if (Number.isFinite(n)) out[k] = n }
  } catch {}
  return out
}

export async function setManual(p: Metric, count: number): Promise<{ ok: boolean; error?: string }> {
  if (![...MANUAL, ...EXTRA].includes(p)) return { ok: false, error: 'not a manual platform' }
  if (!Number.isInteger(count) || count < 0 || count > 100_000_000) return { ok: false, error: 'count must be an integer from 0 to 100000000' }
  try { await writeToday(p, count); return { ok: true } }
  catch { return { ok: false, error: 'could not save' } }
}

// ─── Auto capture ─────────────────────────────────────────────────────────────

async function getJson(url: string): Promise<any> {
  const r = await fetch(url, { signal: AbortSignal.timeout(AUTO_TIMEOUT), cache: 'no-store' })
  if (!r.ok) throw new Error(`http ${r.status}`)
  return r.json()
}

type AutoPlatform = 'discord' | 'bluesky' | 'youtube'
const FETCHERS: Record<AutoPlatform, () => Promise<unknown>> = {
  discord: async () => (await getJson('https://discord.com/api/v10/invites/CSxbWqjsaC?with_counts=true')).approximate_member_count,
  bluesky: async () => (await getJson('https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor=reokiy.bsky.social')).followersCount,
  youtube: async () => {
    const id = encodeURIComponent(process.env.YOUTUBE_CHANNEL_ID ?? '')
    const key = encodeURIComponent(process.env.YOUTUBE_API_KEY ?? '')
    return (await getJson(`https://www.googleapis.com/youtube/v3/channels?part=statistics&id=${id}&key=${key}`)).items?.[0]?.statistics?.subscriberCount
  },
}

type Result = { ok: boolean; count?: number; error?: string }

/** `fail` forces those platforms to throw (dev-only hook; the route gates it on NODE_ENV). */
export async function captureAuto(fail: string[] = []): Promise<Partial<Record<Platform, Result>>> {
  const targets = configuredPlatforms().filter((p): p is AutoPlatform => p in FETCHERS)
  const results: Partial<Record<Platform, Result>> = {}
  await Promise.all(targets.map(async p => {
    try {
      if (fail.includes(p)) throw new Error('forced failure')
      const raw = await FETCHERS[p]() as unknown
      if (typeof raw !== 'number' && typeof raw !== 'string') throw new Error('bad value')
      const n = Number(raw)
      if (!Number.isInteger(n) || n < 0) throw new Error('bad value')
      await writeToday(p, n)
      results[p] = { ok: true, count: n }
    } catch (e) {
      results[p] = { ok: false, error: e instanceof Error ? e.message : 'failed' }
    }
  }))
  try {
    if (!Object.values(results).some(r => r?.ok)) return results
    const now = Date.now()
    if (USE_KV) await (await getRedis()).set(LAST_AUTO, now)
    else { const d = fsRead(); d._lastAuto = now; fsWrite(d) }
  } catch {}
  return results
}

let captureInFlight = false

export async function maybeCapture(maxAgeMs: number): Promise<void> {
  if (captureInFlight) return
  captureInFlight = true
  try {
    const last = USE_KV ? Number(await (await getRedis()).get(LAST_AUTO)) || 0 : Number(fsRead()._lastAuto) || 0
    if (Date.now() - last > maxAgeMs) await captureAuto()
  } catch {} finally { captureInFlight = false }
}
