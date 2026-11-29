/** who may use the commissions room: root, an 'all' session, the owner, or a commissions holder (re-read from the user store on every request by getSession) */
export function canCommissions(s: { r: string; p: string[] | 'all' }): boolean {
  return s.r === 'root' || s.p === 'all' || (Array.isArray(s.p) && (s.p.includes('owner') || s.p.includes('commissions')))
}
