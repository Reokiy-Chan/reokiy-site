/** where the commissions site lives: its own host in production, a subdomain of localhost in dev */
export const COMMISSIONS_URL =
  process.env.NEXT_PUBLIC_COMMISSIONS_URL ?? (process.env.NODE_ENV === 'production' ? 'https://commissions.reokiy.com' : 'http://commissions.localhost:3475')
