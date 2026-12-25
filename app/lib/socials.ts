import path from 'path'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs'
import { USE_KV, getRedis } from './redis'
import { dayKey } from './daily'

export type Platform = 'discord' | 'bluesky' | 'x' | 'fansly'
export const EXTRA = ['hours', 'views', 'steamHours', 'fanslyLikes', 'xViews'] as const
export type Metric = Platform | (typeof EXTRA)[number]

const AUTO_TIMEOUT = 8000
const DATA_DIR = process.env.SOCIALS_DATA_DIR ?? (process.env.VERCEL ? '/tmp' : path.join(/* turbopackIgnore: true */ process.cwd(), 'data'))
const FILE = path.join(/* turbopackIgnore: true */ DATA_DIR, 'socials.json')
const kvKey = (p: Metric) => `reokiy:social:${p}`
const LAST_AUTO = 'reokiy:social:lastAuto'

export const configuredPlatforms = (): Platform[] => ['discord', 'bluesky', 'x', 'fansly']

const STATS_ENV = ['CRON_SECRET', 'X_API_BEARER_TOKEN', 'STEAM_WEB_API_KEY', 'STEAM_ID64'] as const
export type StatsEnv = (typeof STATS_ENV)[number]
export const missingStatsEnv = (): StatsEnv[] => STATS_ENV.filter((key) => !process.env[key]?.trim())

export function automaticMetrics(): Metric[] {
  const metrics: Metric[] = ['discord', 'bluesky', 'fansly', 'fanslyLikes']
  const missing = missingStatsEnv()
  if (!missing.includes('X_API_BEARER_TOKEN')) {
    metrics.push('x')
    if (process.env.X_POST_VIEWS_ENABLED === '1') metrics.push('xViews')
  }
  if (!missing.includes('STEAM_WEB_API_KEY') && !missing.includes('STEAM_ID64')) metrics.push('steamHours')
  return metrics
}

export function manualMetrics(): Metric[] {
  const auto = automaticMetrics()
  return [
    ...(!auto.includes('x') ? ['x' as const] : []),
    'views',
    ...(!auto.includes('steamHours') ? ['hours' as const] : []),
  ]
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
  if (!manualMetrics().includes(p)) return { ok: false, error: 'not a manual platform' }
  if (!Number.isInteger(count) || count < 0 || count > 100_000_000) return { ok: false, error: 'count must be an integer from 0 to 100000000' }
  try { await writeToday(p, count); return { ok: true } }
  catch { return { ok: false, error: 'could not save' } }
}

// ─── Auto capture ─────────────────────────────────────────────────────────────

async function getJson(url: string, headers?: HeadersInit): Promise<any> {
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(AUTO_TIMEOUT), cache: 'no-store' })
  if (!r.ok) throw new Error(`http ${r.status}`)
  return r.json()
}

const VRCHAT_APP = 438100

function count(raw: unknown): number {
  const n = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : raw
  if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < 0) throw new Error('count missing or invalid')
  return n
}

async function steamHours() {
  const query = new URLSearchParams({ key: process.env.STEAM_WEB_API_KEY!, steamid: process.env.STEAM_ID64!, include_played_free_games: '1', 'appids_filter[0]': String(VRCHAT_APP) })
  const body = await getJson('https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?' + query)
  const game = body.response?.games?.find((g: { appid: number }) => g.appid === VRCHAT_APP)
  return Math.floor(count(game?.playtime_forever) / 60)
}

const fanslyProfile = async () => (await getJson('https://apiv3.fansly.com/api/v1/account?usernames=Reokiy&ngsw-bypass=true')).response?.[0]
const xHeaders = () => ({ Authorization: 'Bearer ' + process.env.X_API_BEARER_TOKEN })
const xProfile = async () => (await getJson('https://api.x.com/2/users/by/username/Reoki14?user.fields=public_metrics', xHeaders())).data

async function xPostViews(id: unknown): Promise<number> {
  if (typeof id !== 'string' || !/^\d+$/.test(id)) throw new Error('count missing or invalid')
  const query = new URLSearchParams({ max_results: '10', exclude: 'retweets,replies', 'tweet.fields': 'public_metrics' })
  const body = await getJson('https://api.x.com/2/users/' + id + '/tweets?' + query, xHeaders())
  if (body.meta?.result_count === 0 && !body.errors?.length) return 0
  if (!Array.isArray(body.data) || !body.data.length || body.errors?.length) throw new Error('count missing or invalid')
  return body.data.reduce((sum: number, post: { public_metrics?: { impression_count?: unknown } }) => sum + count(post.public_metrics?.impression_count), 0)
}

type Result = { ok: boolean; count?: number; error?: string }

/** Capture independently so a missing field or provider outage preserves the last good reading. */
export async function captureAuto(fail: string[] = []): Promise<Partial<Record<Metric, Result>>> {
  let fansly: ReturnType<typeof fanslyProfile> | undefined
  let x: ReturnType<typeof xProfile> | undefined
  const getFansly = () => fansly ??= fanslyProfile()
  const getX = () => x ??= xProfile()
  const sources: Partial<Record<Metric, () => Promise<unknown>>> = {
    discord: async () => (await getJson('https://discord.com/api/v10/invites/CSxbWqjsaC?with_counts=true')).approximate_member_count,
    bluesky: async () => (await getJson('https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor=reokiy.bsky.social')).followersCount,
    fansly: async () => (await getFansly())?.followCount,
    fanslyLikes: async () => (await getFansly())?.postLikes,
    x: async () => (await getX())?.public_metrics?.followers_count,
    xViews: async () => xPostViews((await getX())?.id),
    steamHours,
  }
  const results: Partial<Record<Metric, Result>> = {}
  await Promise.all(automaticMetrics().map(async (metric) => {
    try {
      if (fail.includes(metric)) throw new Error('forced failure')
      const value = count(await sources[metric]!())
      await writeToday(metric, value)
      results[metric] = { ok: true, count: value }
    } catch (e) {
      // Upstream errors can include a URL containing a credential. Only return known safe messages.
      const message = e instanceof Error ? e.message : ''
      results[metric] = { ok: false, error: /^(http \d{3}|count missing or invalid|forced failure)$/.test(message) ? message : 'capture unavailable' }
    }
  }))
  try {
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
