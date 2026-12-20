export const SECTIONS = ['home', 'avatars', 'collabs', 'stats', 'commissions', 'raffles', 'music', 'links'] as const
export type Section = typeof SECTIONS[number]
