import { NextRequest, NextResponse } from 'next/server'
import { getSession, type SessionPayload } from './auth'
import { appendAudit, type AuditAction } from './audit'
import { canAdmin, canOwner } from './admin-perms'

export const noStore = { 'Cache-Control': 'no-store' }
export const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: noStore })
export const fail = (error: string, status = 400) => reply({ ok: false, error }, status)

/** 401 without a full session, 403 below the level; otherwise the session (re-read from the user store on every call) */
export async function gate(req: NextRequest, level: 'admin' | 'owner' = 'admin'): Promise<SessionPayload | NextResponse> {
  const s = await getSession(req)
  if (!s || s.setup) return fail('unauthorized', 401)
  if (!(level === 'owner' ? canOwner(s) : canAdmin(s))) return fail('forbidden', 403)
  return s
}

export const audited = (s: SessionPayload, action: AuditAction, target: string, detail?: string) =>
  appendAudit({ action, actorId: s.uid, actorName: s.u, actorUsername: s.u, target, detail }).catch(() => {})
