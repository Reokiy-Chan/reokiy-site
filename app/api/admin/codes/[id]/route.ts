import { NextRequest, NextResponse } from 'next/server'
import { gate } from '@/app/lib/admin-guard'
import { getSession } from '@/app/lib/auth'
import { deleteCode, updateCode, getCode } from '@/app/lib/codes'
import { appendAudit } from '@/app/lib/audit'
import { parseCodeGame } from '@/app/lib/games'

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await gate(req)
  if (session instanceof NextResponse) return session
  const { id } = await params
  const body = await req.json().catch(() => null)
  if (!body) return NextResponse.json({ error: 'Bad request' }, { status: 400 })
  // Allowlist of editable fields — never allow id/used/useCount/usedAt/createdAt
  const EDITABLE = ['code','label','adminNote','rewardType','rewardContent','rewardTitle',
    'giftAnimation','giftStyle','giftBoxColor','giftRibbonColor','giftPattern','giftPatternColor','giftPatternImage',
    'scratchCard','scratchStyle','scratchCardColor','scratchCardLabel','scratchTextColor','scratchAccentColor',
    'scratchCardWidth','scratchCardHeight','scratchRevealThreshold','scratchDifficulty','maxUses','discount','game','plusMonths'] as const
  const patch: Record<string, unknown> = {}
  for (const key of EDITABLE) {
    if (key in body) patch[key] = body[key]
  }
  if ('game' in patch && !parseCodeGame(patch.game)) return NextResponse.json({ error: 'Unknown game' }, { status: 400 })
  if ('discount' in patch) {
    const d = patch.discount as { cents?: unknown; percent?: unknown; type?: unknown } | null
    const cents = Math.round(Number(d?.cents)), percent = Math.round(Number(d?.percent))
    if (!(cents > 0) && !(percent > 0 && percent <= 100)) delete patch.discount
    else patch.discount = { ...(cents > 0 ? { cents } : { percent }), ...(typeof d?.type === 'string' && d.type ? { type: d.type.slice(0, 40) } : {}) }
  }
  if ('plusMonths' in patch) patch.plusMonths = Math.min(24, Math.max(1, Math.round(Number(patch.plusMonths)) || 1))
  const code = await updateCode(id, patch)
  if (!code) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json({ code })
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await gate(req)
  if (session instanceof NextResponse) return session
  const { id } = await params
  const code = await getCode(id)
  await deleteCode(id)
  appendAudit({ action: 'code.delete', actorId: session.uid, actorName: session.u, actorUsername: session.u, target: code?.code, detail: code?.label }).catch(() => {})
  return NextResponse.json({ ok: true })
}