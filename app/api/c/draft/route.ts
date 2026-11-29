import { NextRequest, NextResponse } from 'next/server'
import { getClient } from '@/app/lib/commissions/session'
import { cleanDraft, getDraft, saveDraft } from '@/app/lib/commissions/drafts'

export async function GET(req: NextRequest) {
  const c = await getClient(req)
  if (!c) return NextResponse.json({ error: 'sign in first' }, { status: 401 })
  return NextResponse.json({ draft: await getDraft(c.id) })
}

export async function PUT(req: NextRequest) {
  const c = await getClient(req)
  if (!c) return NextResponse.json({ error: 'sign in first' }, { status: 401 })
  const d = cleanDraft(await req.json().catch(() => null))
  if (!d) return NextResponse.json({ error: 'bad draft' }, { status: 400 })
  await saveDraft(c.id, d)
  return NextResponse.json({ ok: true })
}
