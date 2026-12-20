import { NextRequest, NextResponse } from 'next/server'
import { gate } from '@/app/lib/admin-guard'
import { getSession } from '@/app/lib/auth'
import { listCodes, createCode, getCodeByString } from '@/app/lib/codes'
import { appendAudit } from '@/app/lib/audit'
import { parseCodeGame } from '@/app/lib/games'

export async function GET(req: NextRequest) {
  // the read starts with the session check (nothing is sent unless the check passes): one round trip instead of two
  const [session, codes] = await Promise.all([gate(req), listCodes()])
  if (session instanceof NextResponse) return session
  codes.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return NextResponse.json({ codes })
}

export async function POST(req: NextRequest) {
  const session = await gate(req)
  if (session instanceof NextResponse) return session

  const body = await req.json()
  const {
    code, label, rewardType, rewardContent, rewardTitle,
    giftAnimation, giftStyle, giftBoxColor, giftRibbonColor,
    giftPattern, giftPatternColor, giftPatternImage,
    scratchCard, scratchStyle, scratchCardColor, scratchCardLabel,
    scratchTextColor, scratchAccentColor,
    scratchCardWidth, scratchCardHeight, scratchRevealThreshold,
    scratchDifficulty,
    maxUses, discount, game, plusMonths,
  } = body

  if (!code || !rewardType || (!rewardContent && rewardType !== 'discount')) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
  }

  const parsedGame = parseCodeGame(game)
  if (!parsedGame) return NextResponse.json({ error: 'Unknown game' }, { status: 400 })

  let parsedDiscount: { cents?: number; percent?: number; type?: string } | undefined
  if (rewardType === 'discount') {
    const cents = Math.round(Number(discount?.cents))
    const percent = Math.round(Number(discount?.percent))
    if (!(cents > 0) && !(percent > 0 && percent <= 100)) return NextResponse.json({ error: 'Set euros or a percent (1 to 100) off' }, { status: 400 })
    parsedDiscount = { ...(cents > 0 ? { cents } : { percent }), ...(typeof discount?.type === 'string' && discount.type ? { type: discount.type.slice(0, 40) } : {}) }
  }

  const existing = await getCodeByString(code)
  if (existing) {
    return NextResponse.json({ error: 'Code already exists' }, { status: 409 })
  }

  let parsedMaxUses: number | null | undefined = undefined
  if (maxUses === null || maxUses === 'unlimited') {
    parsedMaxUses = null
  } else if (maxUses !== undefined && maxUses !== '') {
    const n = Number(maxUses)
    if (!isNaN(n) && n > 0) parsedMaxUses = n
  }

  const entry = await createCode({
    code,
    label: label || code,
    rewardType,
    rewardContent: rewardContent || 'commission discount',
    rewardTitle,
    discount: parsedDiscount,
    ...(rewardType === 'vrcplus' ? { plusMonths: Math.min(24, Math.max(1, Math.round(Number(plusMonths)) || 1)) } : {}),
    game: parsedGame,
    giftAnimation:      !!giftAnimation,
    giftStyle:          giftStyle === 'legacy' ? 'legacy' : 'modern',
    giftBoxColor:       giftBoxColor      || '#c41428',
    giftRibbonColor:    giftRibbonColor   || '#fef0f4',
    giftPattern:        giftPattern       || 'none',
    giftPatternColor:   giftPatternColor  || '#ffffff',
    giftPatternImage:   giftPatternImage  || undefined,
    scratchCard:               !!scratchCard,
    scratchStyle:              scratchStyle === 'classic' ? 'classic' : 'lottery',
    scratchCardColor:          scratchCardColor          || '#2a1a2e',
    scratchCardLabel:          scratchCardLabel          || undefined,
    scratchTextColor:          scratchTextColor          || undefined,
    scratchAccentColor:        scratchAccentColor        || '#c41428',
    scratchCardWidth:          scratchCardWidth          ? Number(scratchCardWidth)          : undefined,
    scratchCardHeight:         scratchCardHeight         ? Number(scratchCardHeight)         : undefined,
    scratchRevealThreshold:    scratchRevealThreshold    ? Number(scratchRevealThreshold)    : undefined,
    scratchDifficulty:         scratchDifficulty         || 'normal',
    maxUses: parsedMaxUses,
  })
  await appendAudit({
    action: 'code.create',
    actorId: session.uid, actorName: session.u, actorUsername: session.u,
    target: code, detail: label || code,
  }).catch(() => {})
  return NextResponse.json({ code: entry }, { status: 201 })
}