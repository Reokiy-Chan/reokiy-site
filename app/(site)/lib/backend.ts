import { mockBackend } from './backend.mock'

export interface RaffleView { id: string; prize: string; endsAt: string; entries: number; winners: { name: string; prize: string; month: string }[] }
export interface RaffleSession { user: { id: string; username: string; avatarUrl: string } | null; inServer: boolean; entered: boolean; entryNumber?: number }
export type EnterResult = { ok: true; entryNumber: number } | { ok: false; error: 'unauthenticated' | 'not_in_server' | 'already_entered' | 'ended' }
export interface ShopStatus { open: boolean; slotsTotal: number; slotsLeft: number; working: number; queued: number }
export interface Backend {
  getActiveRaffle(): Promise<RaffleView | null>
  discordLoginUrl(returnTo: string): string
  getRaffleSession(): Promise<RaffleSession>
  enterRaffle(id: string): Promise<EnterResult>
  getShopStatus(): Promise<ShopStatus>
  redeem(code: string): Promise<Response>   // existing POST /api/redeem
}

const notYet = (what: string): never => {
  throw new Error(`backend.live: ${what} not implemented yet`)
}

/** Live implementation: only redeem has an API today; the rest arrives with the backend plan. */
const liveBackend: Backend = {
  getActiveRaffle: async () => notYet('getActiveRaffle'),
  discordLoginUrl: (returnTo) => `/api/auth/discord/login?returnTo=${encodeURIComponent(returnTo)}`,
  getRaffleSession: async () => notYet('getRaffleSession'),
  enterRaffle: async () => notYet('enterRaffle'),
  getShopStatus: async () => {
    const r = await fetch('/api/c/status')
    if (!r.ok) throw new Error('shop status')
    return (await r.json()) as ShopStatus
  },
  redeem: (code) =>
    fetch('/api/redeem', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) }),
}

/** Raffles stay on the mock until the real backend ships; redeem and the shop sign always hit the real API
 *  (mock only with an explicit NEXT_PUBLIC_BACKEND=mock). */
const base: Backend = mockBackend
export const backend: Backend =
  process.env.NEXT_PUBLIC_BACKEND === 'live'
    ? liveBackend
    : process.env.NEXT_PUBLIC_BACKEND === 'mock'
      ? mockBackend
      : { ...base, redeem: liveBackend.redeem, getShopStatus: liveBackend.getShopStatus }
