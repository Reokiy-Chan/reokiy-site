import type { RaffleView } from '../lib/backend'

/** Mockup values, shown until (or if) the backend answers. endsAt is filled in at runtime (2 d 14 h 33 m 8 s from load). */
export const RAFFLE_ENDS_IN_MS = ((2 * 24 + 14) * 3600 + 33 * 60 + 8) * 1000

export const DEFAULT_RAFFLE: RaffleView = {
  id: 'mock-raffle',
  prize: 'Custom photo set + a Discord role',
  endsAt: '',
  entries: 318,
  winners: [
    { name: '@lunaVR', prize: 'photo set', month: 'Oct' },
    { name: '@kitsu', prize: 'avatar edit', month: 'Sep' },
    { name: '@mochi', prize: 'video', month: 'Aug' },
    { name: '@nyx', prize: 'Discord role', month: 'Jul' },
  ],
}

export const CAPSULE_COLORS = ['#c41428', '#f0a0b8', '#9b59b6', '#e9c46a', '#5c1028', '#fde8ef']
export const WINNER_COLORS = ['#c41428', '#f0a0b8', '#9b59b6', '#e9c46a']

export const RAFFLE_IDLE_CAPTION = 'Cheek pressed to the glass, staring at the capsules.'
export const DISCORD_INVITE = 'https://discord.com/invite/CSxbWqjsaC'
