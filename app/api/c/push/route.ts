import { NextRequest, NextResponse } from 'next/server'
import { getClient } from '@/app/lib/commissions/session'
import { addPush, removePush, validSub } from '@/app/lib/commissions/notify'
import { pushConfigured } from '@/app/lib/fansly-push'

/** the public key the browser needs to subscribe, or null when push is not set up */
export async function GET() {
  return NextResponse.json({ key: pushConfigured() ? process.env.VAPID_PUBLIC_KEY ?? null : null })
}

export async function POST(req: NextRequest) {
  const c = await getClient(req)
  if (!c) return NextResponse.json({ error: 'sign in first' }, { status: 401 })
  const sub = validSub(((await req.json().catch(() => null)) as { subscription?: unknown } | null)?.subscription)
  if (!sub) return NextResponse.json({ error: 'bad subscription' }, { status: 400 })
  await addPush(c.id, sub)
  return NextResponse.json({ ok: true })
}

export async function DELETE(req: NextRequest) {
  const c = await getClient(req)
  if (!c) return NextResponse.json({ error: 'sign in first' }, { status: 401 })
  const endpoint = ((await req.json().catch(() => null)) as { endpoint?: unknown } | null)?.endpoint
  if (typeof endpoint === 'string') await removePush(c.id, endpoint)
  return NextResponse.json({ ok: true })
}
