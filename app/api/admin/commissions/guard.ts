import { NextRequest, NextResponse } from 'next/server'
import { allowsSameOriginWrite } from '@/app/lib/request-origin'
import { getSession, type SessionPayload } from '@/app/lib/auth'
import { canCommissions } from '@/app/lib/commissions/can'
import { appendAudit, type AuditAction } from '@/app/lib/audit'

export const NO_STORE = { 'Cache-Control': 'no-store' }
export const send = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: NO_STORE })
export const bad = (error: string, status = 400) => send({ ok: false, error }, status)

/** 401 without a full session, 403 without the commissions permission; otherwise the session */
export async function guard(req: NextRequest): Promise<SessionPayload | NextResponse> {
  if (!allowsSameOriginWrite(req.method, req.nextUrl, req.headers)) return bad('forbidden origin', 403)
  const s = await getSession(req)
  if (!s || s.setup) return bad('unauthorized', 401)
  if (!canCommissions(s)) return bad('forbidden', 403)
  return s
}

export const audit = (s: SessionPayload, action: AuditAction, target: string, detail?: string) =>
  appendAudit({ action, actorId: s.uid, actorName: s.u, actorUsername: s.u, target, detail }).catch(() => {})
