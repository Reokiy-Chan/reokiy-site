import { NextRequest, NextResponse } from 'next/server'
import { gate } from '@/app/lib/admin-guard'
import { validateSession } from '@/app/lib/auth'
import { duplicateRaffle } from '@/app/lib/raffles'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await gate(req)
  if (session instanceof NextResponse) return session
  const { id } = await params
  const copy = await duplicateRaffle(id)
  if (!copy) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json({ raffle: copy })
}