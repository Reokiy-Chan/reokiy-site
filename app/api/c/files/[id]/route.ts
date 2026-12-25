import { NextRequest, NextResponse } from 'next/server'
import { getClient } from '@/app/lib/commissions/session'
import { getSession } from '@/app/lib/auth'
import { fileMeta, readPrivate } from '@/app/lib/commissions/files'
import { canCommissions } from '@/app/lib/commissions/can'
import { getOrder } from '@/app/lib/commissions/orders'

export const runtime = 'nodejs'

const notFound = () => NextResponse.json({ error: 'not found' }, { status: 404 })

/** only the file's client, or an admin with the commissions permission; anyone else gets the same 404 as a missing file */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const m = await fileMeta(id)
  if (!m) return notFound()
  const c = await getClient(req)
  if (m.kind === 'preview' && !m.wm) return notFound() // a preview that was never watermarked is never served
  if (c?.id === m.clientId) {
    // a deliverable only reaches the client once the last payment is in
    if (m.kind === 'file') {
      const o = m.orderId ? await getOrder(m.orderId) : null
      if (!o || !o.payments.rest.paid) return notFound()
    }
  } else {
    const a = await getSession(req)
    if (!a || a.setup || !canCommissions(a)) return notFound()
  }
  const body = await readPrivate(m)
  if (!body) return notFound()
  const inlineImage = m.kind !== 'file' && ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(m.contentType)
  return new NextResponse(body as BodyInit, {
    headers: {
      'content-type': inlineImage || m.kind === 'file' ? m.contentType : 'application/octet-stream',
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
      'content-disposition': inlineImage ? 'inline' : 'attachment',
      'content-security-policy': "sandbox; default-src 'none'",
    },
  })
}
