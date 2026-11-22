import type { Backend, RaffleSession } from './backend'

const ENDS_IN_MS = ((2 * 24 + 14) * 3600 + 33 * 60 + 8) * 1000
const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

let entries = 318
let entered = false
let entryNumber: number | undefined
let requests = 42
let queued = 4

/** Mock backed by the mockup's values; state lives in module memory only. */
export const mockBackend: Backend = {
  async getActiveRaffle() {
    return {
      id: 'mock-raffle',
      prize: 'Custom photo set + a Discord role',
      endsAt: new Date(Date.now() + ENDS_IN_MS).toISOString(),
      entries,
      winners: [],
    }
  },
  discordLoginUrl: (returnTo) => `#discord-login?returnTo=${encodeURIComponent(returnTo)}`,
  async getRaffleSession(): Promise<RaffleSession> {
    await delay(1100)
    return {
      user: { id: 'mock-user', username: 'you', avatarUrl: '' },
      inServer: true,
      entered,
      ...(entered ? { entryNumber } : {}),
    }
  },
  async enterRaffle() {
    if (entered) return { ok: false, error: 'already_entered' }
    entered = true
    entries += 1
    entryNumber = entries
    return { ok: true, entryNumber }
  },
  async getShopStatus() {
    return { open: true, slotsTotal: 5, slotsLeft: 2, working: 3, queued }
  },
  async submitCommission() {
    requests += 1
    queued += 1
    return { ok: true, number: requests + 1, position: 5 }
  },
  async joinWaitlist() {
    return { ok: true }
  },
  redeem: async (code) =>
    code.trim().length >= 4
      ? new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      : new Response(JSON.stringify({ error: 'Invalid code' }), { status: 404, headers: { 'Content-Type': 'application/json' } }),
}
