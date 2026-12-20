// Fails if an app/api/admin/**/route.ts does not check permission with gate() / guard().
// Run: node tools/check-admin-routes.mjs   (also wired as `npm run check:admin`)
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const ROOT = join(process.cwd(), 'app', 'api', 'admin')

// Routes that are intentionally not behind gate(); each says why.
const EXEMPT = {
  'auth/route.ts': 'login itself (password + rate limit); DELETE only clears the cookie',
  'auth/setup/route.ts': 'first-login setup session (setup:true), checks its own session',
  'me/route.ts': 'own profile; answers setup sessions too',
  'calendar/feed/route.ts': 'ICS feed behind a secret token, constant-time compare',
  'settings/status/route.ts': 'public minimal status for the maintenance page',
  'webauthn/login/options/route.ts': 'security-key login, no session yet',
  'webauthn/login/verify/route.ts': 'security-key login, no session yet',
}

function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? walk(p) : n === 'route.ts' ? [p] : []
  })
}

const bad = []
for (const f of walk(ROOT)) {
  const rel = relative(ROOT, f).split(sep).join('/')
  if (rel in EXEMPT) continue
  const src = readFileSync(f, 'utf8')
  const handlers = [...src.matchAll(/export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE)\b/g)].map((m) => m[1])
  // every handler body must call gate( or guard( : count calls >= handlers
  const calls = (src.match(/\bawait\s+(?:gate|guard)\(/g) ?? []).length
  if (calls < handlers.length) bad.push(`${rel}: ${handlers.length} handler(s), ${calls} gate()/guard() call(s)`)
}
if (bad.length) {
  console.error('Admin routes without a permission check:\n  ' + bad.join('\n  '))
  process.exit(1)
}
console.log('admin routes ok')
