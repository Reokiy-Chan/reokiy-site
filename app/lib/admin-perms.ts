/** who may do what in the console. Pure, so it can be tested; routes and rooms both use it. root and an 'all' session may do anything. */
type S = { r: string; p: string[] | 'all' } | null | undefined

const has = (s: S, ...perms: string[]) => !!s && (s.r === 'root' || s.p === 'all' || (Array.isArray(s.p) && perms.some((x) => (s.p as string[]).includes(x))))

/** admin level: settings, accounts, calendar, audit (the same gate the settings and audit routes use) */
export const canAdmin = (s: S) => has(s, 'admin', 'owner', 'settings')
/** owner level: crew, permissions, credential resets */
export const canOwner = (s: S) => has(s, 'owner')
/** the commissions room */
export const canCommissionsRoom = (s: S) => has(s, 'owner', 'commissions')
