import { captchaRequired } from '@/app/lib/captcha'
import { NextRequest, NextResponse } from 'next/server'
import { getCodeByString, consumeCode } from '@/app/lib/codes'
import { getConfig } from '@/app/lib/commissions/config'
import { promoBlocks } from '@/app/lib/commissions/promos'
import { appendEvent, recordThreat, noTok } from '@/app/lib/events'
import { recordCode } from '@/app/lib/daily'
import { geoFromHeaders, placeLabel } from '@/app/lib/geo'
import { pseudonymizeIp } from '@/app/lib/data'
import { resolveGame } from '@/app/lib/games'
import { readSettings, attackRateLimit, getTrueClientIp } from '@/app/lib/settings'
import { getCount, hit } from '@/app/lib/ratelimit'

// Always-on brake against guessing codes: failed attempts per IP (Redis when configured, shared across instances; in-memory otherwise, per instance)
const GUESS_MAX = 10
const GUESS_WINDOW_SEC = 10 * 60

export async function POST(req: NextRequest) {
  const settings = await readSettings()
  if (!settings.redeemEnabled) {
    return NextResponse.json({ error: 'Redeem is temporarily disabled' }, { status: 503 })
  }
  if (settings.attackMode && !attackRateLimit(getTrueClientIp(req.headers))) {
    recordThreat(pseudonymizeIp(getTrueClientIp(req.headers)) ?? 'unknown', 'code guessing', geoFromHeaders(req.headers)).catch(() => {})
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
  }
  const guessKey = `redeem:${getTrueClientIp(req.headers)}`
  if ((await getCount(guessKey).catch(() => 0)) >= GUESS_MAX) return NextResponse.json({ error: 'Too many attempts, try again in a few minutes' }, { status: 429 })
  const miss = () => { hit(guessKey, GUESS_WINDOW_SEC).catch(() => {}) }
  if (captchaRequired(req, settings.attackMode)) {
    return NextResponse.json({ error: 'Captcha required', captchaRequired: true }, { status: 403 })
  }

  const { code } = await req.json().catch(() => ({}))
  if (!code || typeof code !== 'string') {
    return NextResponse.json({ error: 'No code provided' }, { status: 400 })
  }

  const entry = await getCodeByString(code.trim())

  if (!entry) {
    miss()
    return NextResponse.json({ error: 'Invalid code' }, { status: 404 })
  }

  // a gift code of a promotion that is off, not started or over
  if (promoBlocks((await getConfig()).promos ?? [], entry.code, Date.now())) {
    miss()
    return NextResponse.json({ error: 'Invalid code' }, { status: 404 })
  }

  // a commission discount is spent on the commissions site, never here
  if (entry.rewardType === 'discount') {
    return NextResponse.json({ error: 'This code is a commission discount. Use it on commissions.reokiy.com.' }, { status: 422 })
  }

  // Check if exhausted: single-use (used=true) or multi-use exhausted
  const maxUses = entry.maxUses === undefined ? 1 : entry.maxUses
  const useCount = entry.useCount ?? 0
  if (maxUses !== null && entry.used) {
    miss()
    return NextResponse.json({ error: 'Code already used' }, { status: 410 })
  }
  // For unlimited (null) codes, never block. For finite: check count
  if (maxUses !== null && useCount >= maxUses) {
    miss()
    return NextResponse.json({ error: 'Code already used' }, { status: 410 })
  }

  const ok = await consumeCode(entry.id)
  if (!ok) {
    miss()
    return NextResponse.json({ error: 'Code already used' }, { status: 410 })
  }

  const geo = geoFromHeaders(req.headers)
  const place = noTok(placeLabel(geo))
  appendEvent({ kind: 'code', text: 'someone redeemed {obj}' + (place ? ' · ' + place : ''), obj: entry.code, ...geo }).catch(() => {})
  recordCode().catch(() => {})

  return NextResponse.json({
    rewardType:        entry.rewardType,
    rewardContent:     entry.rewardContent,
    rewardTitle:       entry.rewardTitle ?? null,
    plusMonths:        entry.plusMonths ?? null,
    // which minigame stages the reveal ('random' is drawn here; 'classic' = the gift box / scratch wrap below)
    game:              resolveGame(entry.game),
    // Gift box
    giftAnimation:     entry.giftAnimation    ?? false,
    giftStyle:         entry.giftStyle        ?? 'modern',
    giftBoxColor:      entry.giftBoxColor     ?? '#c41428',
    giftRibbonColor:   entry.giftRibbonColor  ?? '#fef0f4',
    giftPattern:       entry.giftPattern      ?? 'none',
    giftPatternColor:  entry.giftPatternColor ?? '#ffffff',
    giftPatternImage:  entry.giftPatternImage ?? null,
    // Scratch card
    scratchCard:            entry.scratchCard            ?? false,
    scratchStyle:           entry.scratchStyle           ?? 'lottery',
    scratchCardColor:       entry.scratchCardColor       ?? '#2a1a2e',
    scratchCardLabel:       entry.scratchCardLabel       ?? null,
    scratchTextColor:       entry.scratchTextColor       ?? null,
    scratchAccentColor:     entry.scratchAccentColor     ?? '#c41428',
    scratchCardWidth:       entry.scratchCardWidth       ?? 360,
    scratchCardHeight:      entry.scratchCardHeight      ?? 160,
    scratchRevealThreshold: entry.scratchRevealThreshold ?? 55,
    scratchDifficulty:      entry.scratchDifficulty      ?? 'normal',
    // Multi-use info (for display)
    maxUses:   entry.maxUses,
    useCount:  (entry.useCount ?? 0) + 1,  // +1 because markUsed just ran
  })
}