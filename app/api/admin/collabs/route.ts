import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { gate, reply, fail, audited } from '@/app/lib/admin-guard'
import { LIMITS, fillerCollabs, parseCollabs, readStoredCollabs, writeCollabs } from '@/app/lib/collabs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Permission: 'admin' level (canAdmin: admin / owner / settings, or root), the same gate as settings and the calendar.

export async function GET(req: NextRequest) {
  const s = await gate(req)
  if (s instanceof NextResponse) return s
  const stored = await readStoredCollabs()
  return reply({ ok: true, collabs: stored?.items ?? fillerCollabs(), saved: !!stored, updatedAt: stored?.updatedAt ?? null })
}

/** Replaces the whole ordered list. An empty list is refused (the site would show the sample ones anyway). */
export async function PUT(req: NextRequest) {
  const s = await gate(req)
  if (s instanceof NextResponse) return s
  const raw = await req.text().catch(() => '')
  if (raw.length > LIMITS.body) return fail('that is too big', 413)
  let body: unknown
  try { body = JSON.parse(raw) } catch { return fail('invalid json') }
  const p = parseCollabs((body as { collabs?: unknown } | null)?.collabs)
  if (!p.ok) return fail(p.error, 400)
  if (!p.items.length) return fail('keep at least one collaborator (an empty board shows the sample ones)', 400)
  try {
    await writeCollabs(p.items)
  } catch {
    return fail('could not save, try again', 500)
  }
  await audited(s, 'collabs.update', 'collabs', `${p.items.length} collaborators`)
  try { revalidatePath('/') } catch {}
  return reply({ ok: true, collabs: p.items, saved: true })
}
