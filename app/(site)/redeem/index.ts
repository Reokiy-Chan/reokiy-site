// The lazy entry of the redeem minigames. RedeemPopup imports this with import() the first time a code with a game is accepted,
// so none of it (nor the game CSS) is part of the page's first load. Each game is its own chunk, loaded when it is picked.
import './redeem.css'
import type { GameId } from '@/app/lib/games'
import createRG from './core'
import createShell from './run'
import { makePrize } from './prize'

const LOADERS: Record<GameId, () => Promise<{ default: (RG: unknown) => void }>> = {
  pachinko: () => import('./games/pachinko'),
  claw: () => import('./games/claw'),
  scratch: () => import('./games/scratch'),
  gacha: () => import('./games/gacha'),
  gift: () => import('./games/gift'),
  safe: () => import('./games/safe'),
  fish: () => import('./games/fish'),
  slots: () => import('./games/slots'),
  fireworks: () => import('./games/fireworks'),
  sling: () => import('./games/sling'),
  tower: () => import('./games/tower'),
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let RG: any = null
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let shell: any = null

/** A mascot-less handle on the shared runtime (audio mute for the popup button, canvas fonts for the prize card). */
export async function loadRedeem(game: GameId) {
  RG ??= createRG()
  shell ??= createShell(RG)
  if (!RG.games[game]) (await LOADERS[game]()).default(RG)
  return {
    RG,
    shell,
    makePrize: (o: { type: string; code: string; title: string; image?: string | null }) => makePrize({ ...o, fd: RG.fd, fb: RG.fb }),
  }
}
