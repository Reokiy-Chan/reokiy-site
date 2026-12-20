import path from 'path'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs'
import { USE_KV, getRedis } from './redis'
import { COLLABORATORS, KINDS, type Collaborator } from '@/app/(site)/content/collabs'

// The collabs board: who she has worked with. Stored as one ordered list (the order is the board order).
// The public site reads the same list through readPublicCollabs(); when nothing is saved (or the store fails) the filler in content/collabs.ts is used.

export type StoredCollab = Collaborator & { id: string }

export const LIMITS = { items: 200, name: 40, handle: 40, note: 160, links: 8, label: 24, href: 300, avatar: 400, dataAvatar: 200_000, body: 2_000_000 }

// ─── Validation (strict; the same function backs the PUT route) ───────────────

const ID = /^[a-z0-9-]{1,40}$/i
const HAT = /^[a-z0-9_-]{1,40}$/i
const DATA_IMG = /^data:image\/(?:png|jpeg|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
// no control characters, no angle brackets (defence in depth: the board escapes these too)
const clean = (v: unknown, max: number, min = 0): string | null => {
  if (typeof v !== 'string') return null
  const t = v.trim()
  // eslint-disable-next-line no-control-regex
  if (t.length < min || t.length > max || /[\u0000-\u001f\u007f<>]/.test(t)) return null
  return t
}
const intIn = (v: unknown, lo: number, hi: number): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi ? v : null)

/** https:// URL, a path on this site ("/x", never "//host"), or "#" (no link yet). Anything else (javascript:, data:, http:) is refused. */
export function safeHref(v: unknown): string | null {
  const t = clean(v, LIMITS.href, 1)
  if (t === null) return null
  if (t === '#') return t
  if (t.startsWith('/') && !t.startsWith('//') && !t.includes('\\')) return t
  if (/^https:\/\/[^\s/]+/i.test(t)) {
    try { return new URL(t).protocol === 'https:' ? t : null } catch { return null }
  }
  return null
}
const safeAvatar = (v: unknown): string | null => {
  if (typeof v !== 'string') return null
  const t = v.trim()
  if (DATA_IMG.test(t)) return t.length <= LIMITS.dataAvatar ? t : null
  const u = safeHref(t)
  return u && u !== '#' && u.length <= LIMITS.avatar ? u : null
}

export type Parsed = { ok: true; items: StoredCollab[] } | { ok: false; error: string }

export function parseCollabs(input: unknown): Parsed {
  if (!Array.isArray(input)) return { ok: false, error: 'collabs must be a list' }
  if (input.length > LIMITS.items) return { ok: false, error: `at most ${LIMITS.items} collaborators` }
  const items: StoredCollab[] = []
  const ids = new Set<string>()
  for (let i = 0; i < input.length; i++) {
    const r = input[i]
    const at = `#${i + 1}`
    if (!isObj(r)) return { ok: false, error: `${at}: not an object` }
    const name = clean(r.name, LIMITS.name, 1)
    if (name === null) return { ok: false, error: `${at}: name needs 1 to ${LIMITS.name} plain characters` }
    const handle = clean(r.handle ?? '', LIMITS.handle)
    if (handle === null) return { ok: false, error: `${name}: handle is too long or has odd characters` }
    if (typeof r.kind !== 'string' || !(KINDS as string[]).includes(r.kind)) return { ok: false, error: `${name}: kind must be "photo shoot" or "video"` }
    const avatar = safeAvatar(r.avatar)
    if (avatar === null) return { ok: false, error: `${name}: avatar must be an https image URL, a /path, or an uploaded image (max 200 KB inline)` }
    const times = intIn(r.times, 0, 999)
    if (times === null) return { ok: false, error: `${name}: times must be a whole number 0 to 999` }
    const since = intIn(r.since, 2000, 2100)
    if (since === null) return { ok: false, error: `${name}: since must be a year, 2000 to 2100` }
    const note = clean(r.note ?? '', LIMITS.note)
    if (note === null) return { ok: false, error: `${name}: note is too long (max ${LIMITS.note}) or has odd characters` }
    if (!Array.isArray(r.links) || r.links.length > LIMITS.links) return { ok: false, error: `${name}: at most ${LIMITS.links} links` }
    const links: Collaborator['links'] = []
    for (const l of r.links) {
      if (!isObj(l)) return { ok: false, error: `${name}: a link is malformed` }
      const label = clean(l.label, LIMITS.label, 1)
      const href = safeHref(l.href)
      if (label === null) return { ok: false, error: `${name}: link names need 1 to ${LIMITS.label} characters` }
      if (href === null) return { ok: false, error: `${name}: link "${label}" must be an https:// address or a /path` }
      links.push({ label, href })
    }
    let hat: string | undefined
    if (r.hat !== undefined && r.hat !== null && r.hat !== '') {
      if (typeof r.hat !== 'string' || !HAT.test(r.hat)) return { ok: false, error: `${name}: hat must be a short id (letters, digits, - _)` }
      hat = r.hat
    }
    let id = typeof r.id === 'string' && ID.test(r.id) ? r.id : ''
    if (!id || ids.has(id)) id = crypto.randomUUID().slice(0, 12)
    ids.add(id)
    items.push({ id, name, handle, kind: r.kind as Collaborator['kind'], avatar, links, times, since, note, ...(hat ? { hat } : {}) })
  }
  return { ok: true, items }
}

// ─── Storage (KV in production, a JSON file locally) ──────────────────────────

const KV_KEY = 'reokiy:collabs'
const DATA_DIR = process.env.VERCEL ? '/tmp' : path.join(/* turbopackIgnore: true */ process.cwd(), 'data')
const FILE = path.join(/* turbopackIgnore: true */ DATA_DIR, 'collabs.json')

type Doc = { items: unknown; updatedAt?: string }

async function readDoc(): Promise<Doc | null> {
  if (USE_KV) {
    const kv = await getRedis()
    return (await kv.get<Doc>(KV_KEY)) ?? null
  }
  if (!existsSync(FILE)) return null
  return JSON.parse(readFileSync(FILE, 'utf-8')) as Doc
}

/** Saved list, or null when nothing valid is saved. Never throws. */
export async function readStoredCollabs(): Promise<{ items: StoredCollab[]; updatedAt?: string } | null> {
  try {
    const d = await readDoc()
    if (!d) return null
    const p = parseCollabs(d.items)
    return p.ok && p.items.length ? { items: p.items, updatedAt: d.updatedAt } : null
  } catch { return null }
}

export async function writeCollabs(items: StoredCollab[]): Promise<void> {
  const doc: Doc = { items, updatedAt: new Date().toISOString() }
  if (USE_KV) {
    const kv = await getRedis()
    await kv.set(KV_KEY, doc)
  } else {
    mkdirSync(DATA_DIR, { recursive: true })
    writeFileSync(FILE, JSON.stringify(doc, null, 2))
  }
}

/** The filler as editable rows, so the room has something to start from. */
export const fillerCollabs = (): StoredCollab[] => COLLABORATORS.map((c, i) => ({ ...c, id: `filler-${i}` }))

/** Public read: only what the board shows (no ids, no timestamps). Saved list, else the filler. Never throws. */
export async function readPublicCollabs(): Promise<Collaborator[]> {
  const s = await readStoredCollabs()
  if (!s) return COLLABORATORS
  return s.items.map(({ id: _id, ...c }) => c)
}
