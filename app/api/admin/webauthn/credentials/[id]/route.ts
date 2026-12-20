import { NextRequest, NextResponse } from 'next/server'
import { gate } from '@/app/lib/admin-guard'
import { removeWebAuthnCredential } from '@/app/lib/users'

export const runtime = 'nodejs'

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await gate(req, 'staff')
  if (session instanceof NextResponse) return session

  const { id } = await params
  // Los IDs de credencial son base64url y pueden contener '/' — están URL‑encoded
  const credId = decodeURIComponent(id)
  await removeWebAuthnCredential(session.uid, credId)
  return NextResponse.json({ ok: true })
}