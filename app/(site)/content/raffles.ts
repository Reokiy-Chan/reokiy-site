import type { RaffleView } from '../lib/backend'

/** Mockup values (NEXT_PUBLIC_BACKEND=mock and the popup's fallback copy); the section itself only shows what the backend returns. endsAt is filled in at runtime (2 d 14 h 33 m 8 s from load). */
export const RAFFLE_ENDS_IN_MS = ((2 * 24 + 14) * 3600 + 33 * 60 + 8) * 1000

export const DEFAULT_RAFFLE: RaffleView = {
  id: 'mock-raffle',
  prize: 'Custom photo set + a Discord role',
  endsAt: '',
  entries: 318,
  winners: [
    { name: '@lunaVR', prize: 'photo set', month: 'Oct' },
    { name: '@kitsu', prize: 'custom avatar', month: 'Sep' },
    { name: '@mochi', prize: 'video', month: 'Aug' },
    { name: '@nyx', prize: 'Discord role', month: 'Jul' },
  ],
}

export const WINNER_COLORS = ['#c41428', '#f0a0b8', '#9b59b6', '#e9c46a']

export const DISCORD_INVITE = 'https://discord.com/invite/CSxbWqjsaC'
