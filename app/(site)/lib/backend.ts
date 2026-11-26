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

/** Live implementation: every call hits the real API. */
const liveBackend: Backend = {
  getActiveRaffle: async () => {
    const r = await fetch('/api/raffles/current', { cache: 'no-store' })
    if (!r.ok) throw new Error('raffle')
    return ((await r.json()) as { raffle: RaffleView | null }).raffle
  },
  discordLoginUrl: (returnTo) => `/api/auth/discord/login?returnTo=${encodeURIComponent(returnTo)}`,
  getRaffleSession: async () => {
    const live = await liveBackend.getActiveRaffle().catch(() => null)
    const r = await fetch(`/api/raffles/session${live ? `?id=${live.id}` : ''}`, { cache: 'no-store' })
    if (!r.ok) throw new Error('session')
    return (await r.json()) as RaffleSession
  },
  enterRaffle: async (id) => {
    const r = await fetch('/api/raffles/enter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) })
    return (await r.json().catch(() => ({ ok: false, error: 'ended' }))) as EnterResult
  },
  getShopStatus: async () => {
    const r = await fetch('/api/c/status')
    if (!r.ok) throw new Error('shop status')
    return (await r.json()) as ShopStatus
  },
  redeem: (code) =>
    fetch('/api/redeem', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) }),
}

/** Everything is live unless NEXT_PUBLIC_BACKEND=mock (the mockup values, for design work). */
export const backend: Backend = process.env.NEXT_PUBLIC_BACKEND === 'mock' ? mockBackend : liveBackend
