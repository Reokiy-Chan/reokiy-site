export const SECTIONS = ['home', 'avatars', 'journey', 'collabs', 'stats', 'commissions', 'raffles', 'music', 'links'] as const
export type Section = typeof SECTIONS[number]
