import path from 'path'
import { randomInt } from 'crypto'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs'
import { withLock } from './commissions/lock'

// ─── Types ──────────────────────────────────────────────────────────────────

export type RaffleStatus = 'active' | 'ended'

export interface RafflePrize {
  id: string
  label: string
  description?: string
  /** a redeem code (see codes.ts) this prize hands out; the winner of the prize gets it */
  codeId?: string
}

export interface RaffleEntry {
  discordUsername: string   // display name only
  discordId?: string        // stable key; absent on legacy / manual entries
  enteredAt: string
}

export interface RaffleWinner {
  discordUsername: string
  discordId?: string
  pickedAt: string
  prizeId?: string   // which prize was assigned
  prizeLabel?: string
  codeId?: string
  /** the code text when the win was made, so the admin can paste it even if the code is edited later */
  code?: string
}

export interface Raffle {
  id: string
  title: string
  description: string
  prizes: RafflePrize[]
  status: RaffleStatus
  endsAt?: string
  autoEnd: boolean
  entries: RaffleEntry[]
  // Multi-winner support
  maxWinners?: number        // default 1 — how many winners to pick
  winners?: RaffleWinner[]   // all picked winners (new)
  // Legacy single-winner fields (kept for compat)
  winnerId?: string
  pickedAt?: string
  // Ban list (admin can exclude participants)
  bannedUsernames?: string[]
  // One entry per IP
  onePerIp?: boolean
  entryIps?: string[]
  createdAt: string
}

// ─── Storage ────────────────────────────────────────────────────────────────

const USE_KV = !!(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN)
const KV_KEY = 'reokiy:raffles'

const DATA_DIR     = process.env.VERCEL ? '/tmp' : path.join(/* turbopackIgnore: true */ process.cwd(), 'data')
const RAFFLES_FILE = path.join(/* turbopackIgnore: true */ DATA_DIR, 'raffles.json')
const BLACKLIST_FILE = path.join(/* turbopackIgnore: true */ DATA_DIR, 'giveaway_blacklist.json')

export interface BlacklistEntry {
  username: string
  reason?: string
  addedAt: string
  addedBy?: string
}

export async function getGlobalBlacklist(): Promise<BlacklistEntry[]> {
  if (USE_KV) {
    const { Redis } = await import('@upstash/redis')
    const kv = Redis.fromEnv()
    const data = await kv.get<BlacklistEntry[]>('giveaway:blacklist')
    return data ?? []
  }
  if (!existsSync(BLACKLIST_FILE)) return []
  try { return JSON.parse(readFileSync(BLACKLIST_FILE, 'utf-8')) as BlacklistEntry[] } catch { return [] }
}

export async function addToGlobalBlacklist(entry: BlacklistEntry): Promise<void> {
  const list = await getGlobalBlacklist()
  if (list.some(e => e.username.toLowerCase() === entry.username.toLowerCase())) return
  const updated = [...list, { ...entry, username: entry.username.toLowerCase() }]
  if (USE_KV) {
    const { Redis } = await import('@upstash/redis')
    await Redis.fromEnv().set('giveaway:blacklist', JSON.stringify(updated))
  } else {
    writeFileSync(BLACKLIST_FILE, JSON.stringify(updated, null, 2))
  }
}

export async function removeFromGlobalBlacklist(username: string): Promise<void> {
  const list = await getGlobalBlacklist()
  const updated = list.filter(e => e.username.toLowerCase() !== username.toLowerCase())
  if (USE_KV) {
    const { Redis } = await import('@upstash/redis')
    await Redis.fromEnv().set('giveaway:blacklist', JSON.stringify(updated))
  } else {
    writeFileSync(BLACKLIST_FILE, JSON.stringify(updated, null, 2))
  }
}

function fsRead(): Raffle[] {
  try {
    if (!existsSync(RAFFLES_FILE)) return []
    return JSON.parse(readFileSync(RAFFLES_FILE, 'utf-8')) as Raffle[]
  } catch { return [] }
}

function fsWrite(raffles: Raffle[]): void {
  try {
    if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true })
    writeFileSync(RAFFLES_FILE, JSON.stringify(raffles, null, 2))
  } catch {}
}

function safeParse<T>(v: unknown): T | null {
  if (v === null || v === undefined) return null
  if (typeof v === 'object') return v as T
  if (typeof v === 'string') {
    try { return JSON.parse(v) as T } catch { return null }
  }
  return null
}

// ─── Public API ─────────────────────────────────────────────────────────────

export async function listRaffles(): Promise<Raffle[]> {
  if (USE_KV) {
    const { Redis } = await import('@upstash/redis')
    const kv = Redis.fromEnv()
    const raw = await kv.hgetall(KV_KEY)
    if (!raw) return []
    return Object.values(raw)
      .flatMap(v => { const r = safeParse<Raffle>(v); return r ? [r] : [] })
  }
  return fsRead()
}

async function getRaffle(id: string): Promise<Raffle | null> {
  if (USE_KV) {
    const { Redis } = await import('@upstash/redis')
    const kv = Redis.fromEnv()
    const raw = await kv.hget(KV_KEY, id)
    return safeParse<Raffle>(raw)
  }
  return fsRead().find(r => r.id === id) ?? null
}

export async function createRaffle(data: Omit<Raffle, 'id' | 'entries' | 'status' | 'createdAt'>): Promise<Raffle> {
  const entry: Raffle = {
    ...data,
    id: crypto.randomUUID(),
    entries: [],
    winners: [],
    status: 'active',
    createdAt: new Date().toISOString(),
  }
  if (USE_KV) {
    const { Redis } = await import('@upstash/redis')
    const kv = Redis.fromEnv()
    await kv.hset(KV_KEY, { [entry.id]: JSON.stringify(entry) })
    return entry
  }
  const raffles = fsRead()
  raffles.push(entry)
  fsWrite(raffles)
  return entry
}

export async function updateRaffle(id: string, patch: Partial<Raffle>): Promise<Raffle | null> {
  if (USE_KV) {
    const { Redis } = await import('@upstash/redis')
    const kv = Redis.fromEnv()
    const raw = await kv.hget(KV_KEY, id)
    const raffle = safeParse<Raffle>(raw)
    if (!raffle) return null
    const updated = { ...raffle, ...patch }
    await kv.hset(KV_KEY, { [id]: JSON.stringify(updated) })
    return updated
  }
  const raffles = fsRead()
  const idx = raffles.findIndex(r => r.id === id)
  if (idx === -1) return null
  raffles[idx] = { ...raffles[idx], ...patch }
  fsWrite(raffles)
  return raffles[idx]
}

export async function deleteRaffle(id: string): Promise<void> {
  if (USE_KV) {
    const { Redis } = await import('@upstash/redis')
    const kv = Redis.fromEnv()
    await kv.hdel(KV_KEY, id)
    return
  }
  fsWrite(fsRead().filter(r => r.id !== id))
}

/** Same account? By Discord id when both sides have one, otherwise by (lowercased) name. */
export function sameAccount(e: { discordUsername: string; discordId?: string }, name: string, id?: string): boolean {
  if (id && e.discordId) return e.discordId === id
  return e.discordUsername.toLowerCase() === name.toLowerCase()
}

export type EnterError = 'not_found' | 'ended' | 'already_entered' | 'ip_limit' | 'forbidden'

export function enterRaffle(id: string, discordUsername: string, ip?: string, discordId?: string): Promise<{ ok: boolean; error?: EnterError }> {
  return withLock('raffle:' + id, async () => {
    const raffle = await getRaffle(id)
    if (!raffle) return { ok: false, error: 'not_found' as const }
    if (raffle.status !== 'active') return { ok: false, error: 'ended' as const }
    if (raffle.endsAt && new Date(raffle.endsAt).getTime() <= Date.now()) return { ok: false, error: 'ended' as const }
    if (raffle.entries.some(e => sameAccount(e, discordUsername, discordId))) return { ok: false, error: 'already_entered' as const }
    if (raffle.onePerIp && ip && (raffle.entryIps ?? []).includes(ip)) return { ok: false, error: 'ip_limit' as const }
    const name = discordUsername.toLowerCase()
    const banned = (raffle.bannedUsernames ?? []).map(b => b.toLowerCase())
    if (banned.includes(name) || (discordId && banned.includes(discordId))) return { ok: false, error: 'forbidden' as const }
    const globalList = await getGlobalBlacklist()
    if (globalList.some(e => e.username === name || (!!discordId && e.username === discordId))) return { ok: false, error: 'forbidden' as const }
    const newEntry: RaffleEntry = { discordUsername, ...(discordId ? { discordId } : {}), enteredAt: new Date().toISOString() }
    const patch: Partial<Raffle> = { entries: [...raffle.entries, newEntry] }
    if (raffle.onePerIp && ip) patch.entryIps = [...(raffle.entryIps ?? []), ip]
    await updateRaffle(id, patch)
    return { ok: true }
  })
}

// Add participant manually (admin only)
export async function addParticipant(id: string, discordUsername: string): Promise<{ ok: boolean; error?: string }> {
  const raffle = await getRaffle(id)
  if (!raffle) return { ok: false, error: 'Giveaway not found' }
  if (raffle.entries.some(e => e.discordUsername.toLowerCase() === discordUsername.toLowerCase())) {
    return { ok: false, error: 'Already participating' }
  }
  const newEntry: RaffleEntry = { discordUsername, enteredAt: new Date().toISOString() }
  await updateRaffle(id, { entries: [...raffle.entries, newEntry] })
  return { ok: true }
}

// Remove participant (admin only)
export async function removeParticipant(id: string, discordUsername: string): Promise<{ ok: boolean; error?: string }> {
  const raffle = await getRaffle(id)
  if (!raffle) return { ok: false, error: 'Giveaway not found' }
  const newEntries = raffle.entries.filter(
    e => e.discordUsername.toLowerCase() !== discordUsername.toLowerCase()
  )
  // Also remove from winners if they were picked
  const newWinners = (raffle.winners ?? []).filter(
    w => w.discordUsername.toLowerCase() !== discordUsername.toLowerCase()
  )
  await updateRaffle(id, { entries: newEntries, winners: newWinners })
  return { ok: true }
}

/** One entry drawn uniformly (crypto random) from those who have not won and are not banned. Names compared lowercase. */
export function drawOne(entries: RaffleEntry[], won: Set<string>, banned: Set<string>, rand: (n: number) => number = randomInt): RaffleEntry | null {
  const eligible = entries.filter(e => !won.has(e.discordUsername.toLowerCase()) && !banned.has(e.discordUsername.toLowerCase()))
  return eligible.length ? eligible[rand(eligible.length)] : null
}

// Pick a winner — supports multi-winner, prize assignment, and respects bans
export function pickWinner(id: string, prizeId?: string) {
  return withLock('raffle:' + id, () => pickWinnerUnlocked(id, prizeId))
}

async function pickWinnerUnlocked(
  id: string,
  prizeId?: string
): Promise<{ ok: boolean; winner?: RaffleWinner; raffle?: Raffle; error?: string }> {
  const raffle = await getRaffle(id)
  if (!raffle) return { ok: false, error: 'Giveaway not found' }
  if (raffle.status !== 'active') return { ok: false, error: 'This giveaway has already ended' }
  if (prizeId !== undefined && (typeof prizeId !== 'string' || !raffle.prizes.some(p => p.id === prizeId))) {
    return { ok: false, error: 'Invalid prize' }
  }
  if (raffle.entries.length === 0) return { ok: false, error: 'No participants' }

    const currentWinners = raffle.winners ?? []
  const currentWinnerNames = new Set(currentWinners.map(w => w.discordUsername.toLowerCase()))
  const banned = new Set((raffle.bannedUsernames ?? []).map(b => b.toLowerCase()))

  const pickedEntry = drawOne(raffle.entries, currentWinnerNames, banned)
  if (!pickedEntry) return { ok: false, error: 'No eligible participants left' }

  // no prize named: the first prize nobody has won yet, then around again
  if (!prizeId && raffle.prizes.length) {
    prizeId = (raffle.prizes.find(p => !currentWinners.some(w => w.prizeId === p.id)) ?? raffle.prizes[currentWinners.length % raffle.prizes.length]).id
  }
  const prize = prizeId ? raffle.prizes.find(p => p.id === prizeId) : undefined
  const prizeLabel = prize?.label

  // a prize with a code: it must exist and still have a use left that no other winner of this raffle holds
  let code: { id: string; code: string } | undefined
  if (prize?.codeId) {
    const c = await (await import('./codes')).getCode(prize.codeId)
    if (!c) return { ok: false, error: `The code of "${prize.label}" no longer exists` }
    const max = c.maxUses === undefined ? 1 : c.maxUses
    // counted over every raffle: a single-use code must not go to winners of two draws
    const given = (await listRaffles()).flatMap(r => r.winners ?? []).filter(w => w.codeId === c.id).length
    if (max !== null && (given >= max || (c.useCount ?? 0) + given >= max)) return { ok: false, error: `Code ${c.code} has no uses left for another winner. Give "${prize.label}" a different code.` }
    code = { id: c.id, code: c.code }
  }

  const winner: RaffleWinner = {
    discordUsername: pickedEntry.discordUsername,
    ...(pickedEntry.discordId ? { discordId: pickedEntry.discordId } : {}),
    pickedAt: new Date().toISOString(),
    prizeId,
    prizeLabel,
    ...(code ? { codeId: code.id, code: code.code } : {}),
  }

  const newWinners = [...currentWinners, winner]
  const shouldEnd = newWinners.length >= (raffle.maxWinners ?? 1)

  const patch: Partial<Raffle> = {
    winners: newWinners,
    // Legacy compat: set winnerId to first winner
    winnerId: newWinners[0]?.discordUsername,
    pickedAt: newWinners[0]?.pickedAt,
    ...(shouldEnd ? { status: 'ended' as RaffleStatus } : {}),
  }

  const updated = await updateRaffle(id, patch)
  return { ok: true, winner, raffle: updated ?? undefined }
}

// Duplicate a raffle (reset entries/winners, set active)
export async function duplicateRaffle(id: string): Promise<Raffle | null> {
  const raffle = await getRaffle(id)
  if (!raffle) return null
  const copy: Raffle = {
    ...raffle,
    id: crypto.randomUUID(),
    title: `${raffle.title} (copia)`,
    entries: [],
    winners: [],
    status: 'active',
    winnerId: undefined,
    pickedAt: undefined,
    createdAt: new Date().toISOString(),
  }
  if (USE_KV) {
    const { Redis } = await import('@upstash/redis')
    const kv = Redis.fromEnv()
    await kv.hset(KV_KEY, { [copy.id]: JSON.stringify(copy) })
    return copy
  }
  const raffles = fsRead()
  raffles.push(copy)
  fsWrite(raffles)
  return copy
}
// ─── Public view ────────────────────────────────────────────────────────────
// What anonymous visitors may see. Never the entry IPs, the ban list or the one-per-IP flag.
export type PublicRaffle = Omit<Raffle, 'entryIps' | 'bannedUsernames' | 'onePerIp'>

export function toPublicRaffle(r: Raffle): PublicRaffle {
  const { entryIps: _ips, bannedUsernames: _banned, onePerIp: _one, ...pub } = r
  return {
    ...pub,
    entries: r.entries.map(e => ({ discordUsername: e.discordUsername, enteredAt: e.enteredAt })),
    ...(r.winners ? { winners: r.winners.map(({ discordId: _id, ...w }) => w) } : {}),
  }
}
