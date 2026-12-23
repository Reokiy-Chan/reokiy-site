import { NextRequest, NextResponse } from 'next/server'
import { getClient } from '@/app/lib/commissions/session'
import { sniffImage } from '@/app/lib/image-sniff'
import { fileMeta, pendingRefs, putPrivate, removePrivate } from '@/app/lib/commissions/files'
import { withLock } from '@/app/lib/commissions/lock'

export const runtime = 'nodejs'

const TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const MAX = 4 * 1024 * 1024 // a serverless request body stops at 4.5 MB, so the browser shrinks bigger photos first
const MAX_REFS = 8

export async function POST(req: NextRequest) {
  const c = await getClient(req)
  if (!c) return NextResponse.json({ error: 'sign in first' }, { status: 401 })
  const f = (await req.formData().catch(() => null))?.get('file')
  if (!(f instanceof Blob)) return NextResponse.json({ error: 'no file' }, { status: 400 })
  if (!TYPES.has(f.type)) return NextResponse.json({ error: 'jpg, png or webp only' }, { status: 400 })
  if (f.size > MAX) return NextResponse.json({ error: 'at most 4 MB per image' }, { status: 400 })
  const bytes = Buffer.from(await f.arrayBuffer())
  const real = sniffImage(bytes.subarray(0, 16)) // the bytes decide, not the declared type
  if (!real || !TYPES.has(real)) return NextResponse.json({ error: 'jpg, png or webp only' }, { status: 400 })
  try {
    return await withLock(`refs:${c.id}`, async () => {
      if ((await pendingRefs(c.id)).length >= MAX_REFS) return NextResponse.json({ error: `at most ${MAX_REFS} references` }, { status: 400 })
      const id = await putPrivate(bytes, real, { clientId: c.id, kind: 'ref' })
      return NextResponse.json({ id })
    }, 60)
  } catch (error) {
    console.error('[commission reference upload]', error instanceof Error ? error.message : 'storage error')
    return NextResponse.json({ error: 'image storage is temporarily unavailable, please try again' }, { status: 503 })
  }
}

/** takes back a reference that is not part of an order yet */
export async function DELETE(req: NextRequest) {
  const c = await getClient(req)
  if (!c) return NextResponse.json({ error: 'sign in first' }, { status: 401 })
  const m = await fileMeta(req.nextUrl.searchParams.get('id') ?? '')
  if (!m || m.clientId !== c.id || m.kind !== 'ref' || m.orderId) return NextResponse.json({ error: 'not found' }, { status: 404 })
  await removePrivate(m)
  return NextResponse.json({ ok: true })
}
