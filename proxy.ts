import { NextRequest, NextResponse } from 'next/server'
import { safeAdminNext } from './app/lib/adminNext'
import { allowsSameOriginWrite } from './app/lib/request-origin'

// Web Crypto API — works in both Edge and Node.js runtimes
async function verifyTokenEdge(token: string, secret: string): Promise<boolean> {
  try {
    const [payloadB64, sig] = token.split('.')
    if (!payloadB64 || !sig) return false
    const key = await crypto.subtle.importKey(
      'raw', new TextEncoder().encode(secret),
      { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
    )
    const sigBuffer = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadB64))
    const expected = Array.from(new Uint8Array(sigBuffer)).map(b => b.toString(16).padStart(2, '0')).join('')
    if (sig.length !== expected.length) return false
    let diff = 0
    for (let i = 0; i < sig.length; i++) diff |= sig.charCodeAt(i) ^ expected.charCodeAt(i)
    return diff === 0
  } catch { return false }
}

// Decodes the JSON identity payload (does NOT verify — call verifyTokenEdge first)
function decodePayload(token: string): { r?: string; setup?: boolean; p?: string[] | 'all'; iat?: number } | null {
  try {
    const [payloadB64] = token.split('.')
    const json = atob(payloadB64.replace(/-/g, '+').replace(/_/g, '/'))
    return JSON.parse(json)
  } catch { return null }
}

// ─── Maintenance flag ─────────────────────────────────────────────────────────
// Reads Upstash directly when configured (fast + works on cold edge instances),
// falls back to the settings API for local/file-system mode. Short cache so a
// toggle propagates within a few seconds, stale value kept on fetch errors.

let maintenanceCache: { value: boolean; at: number } = { value: false, at: 0 }
const MAINTENANCE_TTL = 5_000

async function fetchMaintenanceFlag(origin: string): Promise<boolean | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN
  if (url && token) {
    try {
      const res = await fetch(`${url}/get/reokiy:settings`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(2500),
      })
      if (res.ok) {
        const d = await res.json() as { result: string | null }
        if (!d.result) return false
        const settings = typeof d.result === 'string' ? JSON.parse(d.result) : d.result
        return !!settings?.maintenanceMode
      }
    } catch { }
    return null
  }
  try {
    const res = await fetch(`${origin}/api/settings/status`, { signal: AbortSignal.timeout(2500) })
    if (res.ok) {
      const d = await res.json() as { maintenance?: boolean }
      return !!d.maintenance
    }
  } catch { }
  return null
}

async function isMaintenanceOn(origin: string): Promise<boolean> {
  if (Date.now() - maintenanceCache.at < MAINTENANCE_TTL) return maintenanceCache.value
  const flag = await fetchMaintenanceFlag(origin)
  if (flag !== null) maintenanceCache = { value: flag, at: Date.now() }
  return maintenanceCache.value
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (pathname === '/mascot' || pathname.startsWith('/mascot/')) {
    if (process.env.NODE_ENV !== 'development' || process.env.VERCEL) {
      return new NextResponse(null, { status: 404, headers: { 'Cache-Control': 'no-store' } })
    }
    return NextResponse.next()
  }

  // Matched API routes keep their normal routing and authentication.
  if (pathname.startsWith('/api/')) {
    if (!allowsSameOriginWrite(request.method, request.nextUrl, request.headers)) {
      return NextResponse.json({ error: 'forbidden origin' }, { status: 403, headers: { 'Cache-Control': 'no-store' } })
    }
    return NextResponse.next()
  }

  // Maintenance mode — admin keeps working, everything else goes to /maintenance
  if (!pathname.startsWith('/admin') && pathname !== '/maintenance') {
    if (await isMaintenanceOn(request.nextUrl.origin)) {
      return NextResponse.redirect(new URL('/maintenance', request.url))
    }
  }
  // When maintenance is off, /maintenance bounces back home
  if (pathname === '/maintenance' && !(await isMaintenanceOn(request.nextUrl.origin))) {
    return NextResponse.redirect(new URL('/', request.url))
  }

  // commissions.* host: /admin does not exist here, everything else is served from the /c route group
  const host = (request.headers.get('host') ?? '').toLowerCase()
  const onCommissions = host.startsWith('commissions.')
  if (onCommissions && pathname.startsWith('/admin')) return new NextResponse('Not Found', { status: 404 })

  if (pathname.startsWith('/admin') && !pathname.startsWith('/admin/login')) {
    // Same name as SESSION_COOKIE_NAME in app/lib/auth.ts (kept inline: auth.ts pulls in node-only modules)
    const token = request.cookies.get(process.env.NODE_ENV === 'development' ? 'admin_session_dev' : 'admin_session')?.value
    const secret = process.env.ADMIN_SECRET // no fallback: a missing secret locks the panel instead of opening it

    // Sends the visitor to the login and remembers where they were headed
    const toLogin = () => {
      const url = new URL('/admin/login', request.url)
      const next = safeAdminNext(pathname + request.nextUrl.search)
      if (next && next !== '/admin') url.searchParams.set('next', next)
      return NextResponse.redirect(url)
    }

    if (!token || !secret || !(await verifyTokenEdge(token, secret))) {
      return toLogin()
    }

    const payload = decodePayload(token)

    // ✅ FIX: Si el payload no es JSON válido con identidad → rechazar
    // Same 12 h lifetime as SESSION_TTL_MS; the API re-checks the user on every request
    if (!payload || !payload.r || typeof payload.iat !== 'number' || Date.now() - payload.iat > 12 * 60 * 60 * 1000) {
      return toLogin()
    }

    // Setup token solo sirve para terminar el setup
    if (payload.setup) {
      return toLogin()
    }

    // Permission gate: non-root users must have 'admin' or 'owner'
    if (payload.r !== 'root') {
      const perms = Array.isArray(payload.p) ? payload.p : []
      // a commissions-only user gets the commissions room and nothing else
      const hasAccess = perms.includes('admin') || perms.includes('owner') || (perms.includes('commissions') && (pathname === '/admin/commissions' || pathname.startsWith('/admin/commissions/')))
      if (!hasAccess) {
        // logged in but not allowed here: send them somewhere they can use, never back to the login (that would loop)
        const dest = perms.includes('commissions') ? '/admin/commissions' : '/'
        return NextResponse.redirect(new URL(dest, request.url))
      }
    }
  }

  // Inject x-pathname for any layouts that still need it
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-pathname', pathname)
  if (onCommissions && pathname !== '/maintenance' && pathname !== '/c' && !pathname.startsWith('/c/') && !/\.[a-z0-9]+$/i.test(pathname)) {
    const url = request.nextUrl.clone()
    url.pathname = pathname === '/' ? '/c' : `/c${pathname}`
    return NextResponse.rewrite(url, { request: { headers: requestHeaders } })
  }
  return NextResponse.next({ request: { headers: requestHeaders } })
}

export const config = {
  matcher: [
    '/mascot/:path*',
    '/api/admin/:path*',
    '/api/c/:path*',
    '/api/redeem',
    '/api/auth/discord/logout',
    // robots, sitemap, manifest and the Search Console file stay reachable during maintenance
    '/((?!_next/static|_next/image|favicon.ico|robots\\.txt|sitemap\\.xml|manifest\\.webmanifest|google[0-9a-f]+\\.html|api|.*\\.(?:png|jpg|jpeg|svg|ico|webp|mp3|mp4)).*)',
  ],
}
