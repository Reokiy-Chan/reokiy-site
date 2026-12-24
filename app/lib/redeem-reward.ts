import type { RedeemCode } from './codes'
import { resolveGame } from './games'

/** Shared gift and game configuration for both regular and commission codes. */
export function redeemReward(entry: RedeemCode, useCount = (entry.useCount ?? 0) + 1) {
  return {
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
    useCount:  useCount,
  }
}