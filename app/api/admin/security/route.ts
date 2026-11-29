import { NextRequest } from 'next/server'
import { listAudit } from '@/app/lib/audit'
import { listEvents } from '@/app/lib/events'
import { readSettings } from '@/app/lib/settings'
import { listUsers } from '@/app/lib/users'
import { channelStatus } from '@/app/lib/fansly-notify'
import { gate, reply } from '@/app/lib/admin-guard'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const WATCHED = new Set(['login.success', 'login.fail', 'login.locked', 'settings.update', 'user.create', 'user.delete', 'user.suspend', 'user.unsuspend', 'user.resetOtp', 'user.requirePasswordChange', 'webauthn.register', 'webauthn.delete', 'account.password'])

/** everything the security room shows: the lever, threats of the last 24 h, the sign-in and security log, who is signed in */
export async function GET(req: NextRequest) {
  const s = await gate(req)
  if (!('uid' in s)) return s
  const [settings, threats, audit, users] = await Promise.all([readSettings(), listEvents({ kind: 'threat', sinceMs: Date.now() - 86_400_000, limit: 100 }), listAudit(300), listUsers()])
  return reply({
    attackMode: settings.attackMode,
    channels: channelStatus(),
    threats,
    log: audit.filter((a) => WATCHED.has(a.action)).slice(0, 80).map((a) => ({ id: a.id, action: a.action, who: a.actorUsername, target: a.target ?? '', detail: a.detail ?? '', ts: Date.parse(a.ts) })),
    sessions: users.filter((u) => !u.pendingSetup).map((u) => ({ id: u.id, name: u.name, username: u.username, isRoot: !!u.isRoot, suspended: !!u.suspended, lastLogin: u.lastLogin ?? null, lastActive: u.lastActive ?? null, keys: u.webauthnCredentials?.length ?? 0 })),
  })
}
