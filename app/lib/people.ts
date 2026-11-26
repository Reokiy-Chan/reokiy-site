// The accounts directory. There is no account table: a person exists because they entered a raffle or placed a commission,
// so the list is built from those two stores, plus the raffle blacklist, the commission bans and the private notes.
import type { Raffle, BlacklistEntry } from './raffles'
import type { Order } from './commissions/orders'
import type { Ban } from './commissions/queue'

export type Person = {
  key: string
  name: string
  avatar: string | null
  /** commission client id: only people with one can be sent a notification */
  clientId: string | null
  raffles: number
  won: number
  commissions: number
  firstSeen: number
  lastSeen: number
  banned: 'raffles' | 'commissions' | 'both' | null
  note: string
}

const norm = (s: string) => s.trim().toLowerCase().replace(/^@/, '')

export function buildPeople(a: { raffles: Raffle[]; orders: Order[]; blacklist: BlacklistEntry[]; banned: Record<string, Ban>; notes: Record<string, string>; now?: number }): Person[] {
  const now = a.now ?? Date.now()
  const byKey = new Map<string, Person>()
  const byName = new Map<string, Person>()
  const get = (id: string | undefined, name: string): Person => {
    const n = norm(name)
    let p = (id && byKey.get(id)) || byName.get(n)
    if (!p) {
      p = { key: id ?? 'n:' + n, name: name.trim().replace(/^@/, ''), avatar: null, clientId: null, raffles: 0, won: 0, commissions: 0, firstSeen: Infinity, lastSeen: 0, banned: null, note: '' }
      byKey.set(p.key, p)
    }
    if (id) byKey.set(id, p)
    byName.set(n, p)
    return p
  }
  const seen = (p: Person, t: number) => { if (Number.isFinite(t)) { p.firstSeen = Math.min(p.firstSeen, t); p.lastSeen = Math.max(p.lastSeen, t) } }

  for (const r of a.raffles) {
    for (const e of r.entries) { const p = get(e.discordId, e.discordUsername); p.raffles++; seen(p, Date.parse(e.enteredAt)) }
    for (const w of r.winners ?? []) { const p = get(w.discordId, w.discordUsername); p.won++; seen(p, Date.parse(w.pickedAt)) }
  }
  for (const o of a.orders) {
    const p = get(o.clientId, o.client.name)
    p.clientId = o.clientId
    p.commissions++
    if (o.client.avatar) p.avatar = o.client.avatar
    seen(p, o.createdAt)
  }
  const black = new Set(a.blacklist.map((b) => norm(b.username)))
  const out = [...new Set(byKey.values())]
  for (const p of out) {
    const r = black.has(norm(p.name))
    const b = p.clientId ? a.banned[p.clientId] : undefined
    const c = !!b && (b.until === null || b.until > now)
    p.banned = r && c ? 'both' : r ? 'raffles' : c ? 'commissions' : null
    p.note = a.notes[p.key] ?? ''
    if (!Number.isFinite(p.firstSeen)) p.firstSeen = 0
  }
  return out.sort((x, y) => y.lastSeen - x.lastSeen)
}
