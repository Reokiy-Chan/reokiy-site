export const AVATAR_INTERNAL_DAYS = 7
export const AVATAR_PUBLIC_DAYS = 10
const DAY_MS = 86_400_000

/** An avatar's target starts when the deposit is confirmed. Other commission types retain their own estimates. */
export function avatarDeadlines(order: { type: string; payments: { deposit: { paid: boolean; paidAt?: number } } }) {
  const { paid, paidAt } = order.payments.deposit
  if (order.type !== 'edit' || !paid || !paidAt) return null
  return { internal: paidAt + AVATAR_INTERNAL_DAYS * DAY_MS, customer: paidAt + AVATAR_PUBLIC_DAYS * DAY_MS }
}
