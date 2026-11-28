// The redeem minigames. A code stores one of these (or 'classic' = the old gift box / scratch wrap, or 'random' = picked when redeemed).
// The game only stages the reveal: the prize is fixed by the code, so no game can lose it.
// Shared by the admin (picker) and the server (validation), so it imports nothing.

export const GAME_IDS = ['pachinko', 'claw', 'scratch', 'gacha', 'gift', 'safe', 'fish', 'slots', 'fireworks', 'sling', 'tower'] as const
export type GameId = (typeof GAME_IDS)[number]
/** What a code stores. 'classic' is also what a code without the field means. */
export type CodeGame = GameId | 'classic' | 'random'

export const GAME_INFO: Record<GameId, { label: string; hint: string }> = {
  pachinko: { label: 'pachinko', hint: 'pull the lever, three balls' },
  claw: { label: 'claw machine', hint: 'grab a capsule' },
  scratch: { label: 'scratch card (new)', hint: 'scratch the foil off' },
  gacha: { label: 'gashapon', hint: 'turn the crank' },
  gift: { label: 'gift box (new)', hint: 'tap it three times' },
  safe: { label: 'safe dial', hint: 'crack the combo' },
  fish: { label: 'gift fishing', hint: 'cast, wait, pull' },
  slots: { label: 'sticker machine', hint: 'stop three reels' },
  fireworks: { label: 'fireworks', hint: 'light the fuse' },
  sling: { label: 'slingshot', hint: 'hit the heart pinata' },
  tower: { label: 'tower', hint: 'pull the blocks out' },
}

export const isGameId = (g: unknown): g is GameId => typeof g === 'string' && (GAME_IDS as readonly string[]).includes(g)
/** a value a client may send for a code's game (absent = classic) */
export const parseCodeGame = (g: unknown): CodeGame | null =>
  g === undefined || g === null || g === '' ? 'classic' : g === 'classic' || g === 'random' || isGameId(g) ? g : null
/** the game that really plays: 'random' becomes one of the eleven, anything unknown the classic reveal */
export const resolveGame = (g: unknown): GameId | 'classic' => (g === 'random' ? GAME_IDS[Math.floor(Math.random() * GAME_IDS.length)] : isGameId(g) ? g : 'classic')
