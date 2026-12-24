import path from 'path'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs'
import { USE_KV, getRedis } from './redis'
import { withLock } from './commissions/lock'
import type { Line } from './commissions/types'
import { getConfig } from './commissions/config'
import { promoBlocks } from './commissions/promos'
import type { CodeGame } from './games'
// ─── Types ─────────────────────────────────────────────────────────────────

export type RewardType = 'link' | 'text' | 'image' | 'fansly' | 'discount' | 'vrcplus'

export type GiftPattern =
  | 'none'
  | 'dots'
  | 'stripes'
  | 'stars'
  | 'hearts'
  | 'checks'
  | 'diamonds'
  | 'waves'
  | 'zigzag'
  | 'custom'

export type ScratchDifficulty = 'easy' | 'normal' | 'hard' | 'very_hard'

export type GiftStyle = 'modern' | 'legacy'

export type ScratchStyle = 'classic' | 'lottery'

export interface RedeemCode {
  id: string
  code: string
  label: string
  adminNote?: string
  /** Private commission delivery; redemption requires the order owner. */
  deliveryOrderId?: string
  rewardType: RewardType
  rewardContent: string
  rewardTitle?: string
  // commission discount: euros or a percent off, optionally for one commission type
  discount?: { cents?: number; percent?: number; type?: string }
  // vrchat plus gift: how many months it is worth (rewardContent is the gift link or code)
  plusMonths?: number
  // how the reveal is staged: one of the minigames, 'random', or 'classic' (gift box / scratch wrap below; also what no value means)
  game?: CodeGame
  // Gift box
  giftAnimation?: boolean
  giftStyle?: GiftStyle        // 'modern' (default) or 'legacy' (old aspect)
  giftBoxColor?: string
  giftRibbonColor?: string
  giftPattern?: GiftPattern
  giftPatternColor?: string
  giftPatternImage?: string
  // Scratch card
  scratchCard?: boolean
  scratchStyle?: ScratchStyle    // 'lottery' (default, ticket look) or 'classic'
  scratchCardColor?: string
  scratchCardLabel?: string
  scratchTextColor?: string
  scratchAccentColor?: string
  scratchCardWidth?: number
  scratchCardHeight?: number
  scratchRevealThreshold?: number
  scratchDifficulty?: ScratchDifficulty  // brush size: easy=big, very_hard=tiny
  // Multi-use
  maxUses?: number | null   // null=unlimited, undefined/1=single-use
  useCount?: number         // how many times redeemed
  used: boolean
  usedAt?: string
  createdAt: string
}

// ─── Storage ────────────────────────────────────────────────────────────────

const KV_KEY = 'reokiy:codes'

const DATA_DIR   = process.env.CODES_DATA_DIR ?? (process.env.VERCEL ? '/tmp' : path.join(/* turbopackIgnore: true */ process.cwd(), 'data'))
const CODES_FILE = path.join(/* turbopackIgnore: true */ DATA_DIR, 'codes.json')

function fsRead(): RedeemCode[] {
  try {
    if (!existsSync(CODES_FILE)) return []
    return JSON.parse(readFileSync(CODES_FILE, 'utf-8')) as RedeemCode[]
  } catch { return [] }
}

function fsWrite(codes: RedeemCode[]): void {
  try {
    if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true })
    writeFileSync(CODES_FILE, JSON.stringify(codes, null, 2))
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

export async function listCodes(): Promise<RedeemCode[]> {
  if (USE_KV) {
    const kv = await getRedis()
    const raw = await kv.hgetall(KV_KEY)
    if (!raw) return []
    return Object.values(raw)
      .flatMap(v => { const r = safeParse<RedeemCode>(v); return r ? [r] : [] })
  }
  return fsRead()
}

export async function getCode(id: string): Promise<RedeemCode | null> {
  if (USE_KV) {
    const kv = await getRedis()
    const raw = await kv.hget(KV_KEY, id)
    return safeParse<RedeemCode>(raw)
  }
  return fsRead().find(c => c.id === id) ?? null
}

export async function getCodeByString(code: string): Promise<RedeemCode | null> {
  const all = await listCodes()
  return all.find(c => c.code.toLowerCase() === code.toLowerCase()) ?? null
}

export async function createCode(data: Omit<RedeemCode, 'id' | 'used' | 'useCount' | 'createdAt'>): Promise<RedeemCode> {
  const entry: RedeemCode = {
    ...data,
    id: crypto.randomUUID(),
    used: false,
    useCount: 0,
    createdAt: new Date().toISOString(),
  }
  if (USE_KV) {
    const kv = await getRedis()
    await kv.hset(KV_KEY, { [entry.id]: JSON.stringify(entry) })
    return entry
  }
  const codes = fsRead()
  codes.push(entry)
  fsWrite(codes)
  return entry
}

/** takes one use of a code, atomically: two callers racing for the last use get one true and one false */
export const consumeCode = (id: string): Promise<boolean> => withLock('code:' + id, () => markUsed(id))

/** what a discount code takes off a commission, without using it up */
export async function previewDiscount(code: string, typeKey: string, subtotalCents: number): Promise<{ ok: true; id: string; line: Line } | { ok: false; error: 'unknown' | 'used' | 'wrong_type' }> {
  const c = await getCodeByString(code.trim())
  if (!c || c.rewardType !== 'discount' || !c.discount) return { ok: false, error: 'unknown' }
  if (promoBlocks((await getConfig()).promos ?? [], c.code, Date.now())) return { ok: false, error: 'unknown' }
  const max = c.maxUses === undefined ? 1 : c.maxUses
  if (c.used || (max !== null && (c.useCount ?? 0) >= max)) return { ok: false, error: 'used' }
  if (c.discount.type && c.discount.type !== typeKey) return { ok: false, error: 'wrong_type' }
  const off = c.discount.cents ?? Math.round(subtotalCents * (c.discount.percent ?? 0) / 100)
  return { ok: true, id: c.id, line: { label: `code ${c.code}`, cents: -Math.min(Math.max(0, off), subtotalCents) } }
}

// Returns true if use registered, false if exhausted/not found
export async function markUsed(id: string): Promise<boolean> {
  if (USE_KV) {
    const kv = await getRedis()
    const raw = await kv.hget(KV_KEY, id)
    const entry = safeParse<RedeemCode>(raw)
    if (!entry) return false

    const maxUses = entry.maxUses === undefined ? 1 : entry.maxUses
    const useCount = entry.useCount ?? 0
    if (maxUses !== null && useCount >= maxUses) return false

    entry.useCount = useCount + 1
    if (maxUses !== null && entry.useCount >= maxUses) {
      entry.used = true
      entry.usedAt = new Date().toISOString()
    }
    await kv.hset(KV_KEY, { [id]: JSON.stringify(entry) })
    return true
  }

  const codes = fsRead()
  const idx = codes.findIndex(c => c.id === id)
  if (idx === -1) return false

  const entry = codes[idx]
  const maxUses = entry.maxUses === undefined ? 1 : entry.maxUses
  const useCount = entry.useCount ?? 0
  if (maxUses !== null && useCount >= maxUses) return false

  codes[idx].useCount = useCount + 1
  if (maxUses !== null && codes[idx].useCount! >= maxUses) {
    codes[idx].used = true
    codes[idx].usedAt = new Date().toISOString()
  }
  fsWrite(codes)
  return true
}

type EditableCodeFields = Partial<Omit<RedeemCode, 'id' | 'used' | 'useCount' | 'usedAt' | 'createdAt'>>

/** when the limit changes, `used` follows the count again (raising it reopens an exhausted code) */
export function syncUsed(c: RedeemCode, patch: EditableCodeFields): RedeemCode {
  if (!('maxUses' in patch)) return c
  const max = c.maxUses === undefined ? 1 : c.maxUses
  const used = max !== null && (c.useCount ?? 0) >= max
  const out = { ...c, used }
  if (!used) delete out.usedAt
  return out
}

export async function updateCode(id: string, patch: EditableCodeFields): Promise<RedeemCode | null> {
  if (USE_KV) {
    const kv = await getRedis()
    const raw = await kv.hget(KV_KEY, id)
    if (!raw) return null
    const code = typeof raw === 'string' ? JSON.parse(raw) as RedeemCode : raw as RedeemCode
    const updated = syncUsed({ ...code, ...patch }, patch)
    await kv.hset(KV_KEY, { [id]: JSON.stringify(updated) })
    return updated
  }
  const codes = fsRead()
  const idx = codes.findIndex(c => c.id === id)
  if (idx === -1) return null
  const updated = syncUsed({ ...codes[idx], ...patch }, patch)
  codes[idx] = updated
  fsWrite(codes)
  return updated
}

export async function deleteCode(id: string): Promise<void> {
  if (USE_KV) {
    const kv = await getRedis()
    await kv.hdel(KV_KEY, id)
    return
  }
  const codes = fsRead().filter(c => c.id !== id)
  fsWrite(codes)
}