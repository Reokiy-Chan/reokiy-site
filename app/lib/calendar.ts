// The private calendar of plans (meetings). Nothing here ever sends an invitation: it is a list, plus a secret ics feed for the owner's phone.
import { randomBytes, randomUUID, timingSafeEqual } from 'crypto'
import { store } from './commissions/store'

export type Plan = { id: string; date: string; time: string; who: { name: string; avatar: string | null }; what: string; createdAt: number }

const DATE = /^\d{4}-\d{2}-\d{2}$/
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

/** a plan from untrusted input, or an error */
export function cleanPlan(b: { date?: unknown; time?: unknown; who?: { name?: unknown; avatar?: unknown } | null; what?: unknown } | null): { ok: true; plan: Omit<Plan, 'id' | 'createdAt'> } | { ok: false; error: string } {
  const date = typeof b?.date === 'string' ? b.date : ''
  if (!DATE.test(date) || Number.isNaN(Date.parse(date))) return { ok: false, error: 'pick a day' }
  const time = typeof b?.time === 'string' ? b.time : ''
  if (time && !TIME.test(time)) return { ok: false, error: 'that time does not look right' }
  const name = typeof b?.who?.name === 'string' ? b.who.name.trim().slice(0, 60) : ''
  if (!name) return { ok: false, error: 'who are you meeting?' }
  const av = typeof b?.who?.avatar === 'string' && /^(https:\/\/|\/)/.test(b.who.avatar) ? b.who.avatar.slice(0, 400) : null
  const what = typeof b?.what === 'string' ? b.what.trim().slice(0, 120) : ''
  return { ok: true, plan: { date, time, who: { name, avatar: av }, what } }
}

export const listPlans = async (): Promise<Plan[]> =>
  Object.values(await store.hgetall<Plan>('calendar')).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
export async function addPlan(p: Omit<Plan, 'id' | 'createdAt'>): Promise<Plan> {
  const plan: Plan = { ...p, id: randomUUID(), createdAt: Date.now() }
  await store.hset('calendar', plan.id, plan)
  return plan
}
export const removePlan = (id: string) => store.hdel('calendar', id)

/** the secret in the feed address; made on first use */
export async function feedToken(rotate = false): Promise<string> {
  const have = rotate ? null : await store.get<string>('calendar-token')
  if (have) return have
  const t = randomBytes(18).toString('base64url')
  await store.set('calendar-token', t)
  return t
}
export function sameToken(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
const compact = (d: string) => d.replace(/-/g, '')
/** an ics file: timed plans last an hour in floating local time, plans without a time are all-day */
export function toIcs(plans: Plan[]): string {
  const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//reokiy//console calendar//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:reokiy plans']
  for (const p of plans) {
    out.push('BEGIN:VEVENT', `UID:${p.id}@reokiy`, `DTSTAMP:${new Date(p.createdAt).toISOString().replace(/[-:]|\.\d{3}/g, '')}`)
    if (p.time) {
      const [h, m] = p.time.split(':').map(Number)
      out.push(`DTSTART:${compact(p.date)}T${p.time.replace(':', '')}00`, `DTEND:${compact(p.date)}T${String(Math.min(23, h + 1)).padStart(2, '0')}${String(h >= 23 ? 59 : m).padStart(2, '0')}00`)
    } else {
      const next = new Date(Date.parse(p.date) + 86_400_000).toISOString().slice(0, 10)
      out.push(`DTSTART;VALUE=DATE:${compact(p.date)}`, `DTEND;VALUE=DATE:${compact(next)}`)
    }
    out.push(`SUMMARY:${esc(p.what ? `${p.who.name}: ${p.what}` : p.who.name)}`, 'END:VEVENT')
  }
  out.push('END:VCALENDAR')
  return out.join('\r\n') + '\r\n'
}
