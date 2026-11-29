// Pure (edge-safe) helpers for the admin login `?next=` return path.

/** Same-origin path under /admin only (never the login itself); anything else is null. */
export function safeAdminNext(r: string | null | undefined): string | null {
  if (!r || r.length > 512 || /[\u0000- \u007f-\u009f\\]/.test(r)) return null
  if (!r.startsWith('/admin') || r.startsWith('//')) return null
  try {
    const u = new URL(r, 'https://admin.invalid')
    if (u.origin !== 'https://admin.invalid') return null
    if (u.pathname !== '/admin' && !u.pathname.startsWith('/admin/')) return null
    if (u.pathname === '/admin/login' || u.pathname.startsWith('/admin/login/')) return null
    return u.pathname + u.search
  } catch { return null }
}
