import { art } from './art'

export interface SaveSlot {
  title: string
  date: string
  level: number
  /** Full screenshot; the slot thumbnail is the sibling `s_<name>` file. */
  image: string
  stats: [string, string][]
  achievements: string[]
  corrupted?: boolean
  /** Mascot caption once the save has loaded (mockup-only text). */
  respawn: string
}

const img = (n: number) => art(n - 1)

export const SAVES: SaveSlot[] = [
  { title: 'First night', date: '2021 · VRChat', level: 1, image: img(1), stats: [['12h', 'playtime'], ['0', 'followers'], ['1', 'avatars']], achievements: ['Found the mute button', 'Fell off the map'], respawn: 'Respawns in a default avatar. Looks around, lost.' },
  { title: 'Unity, attempt #1', date: '2022 · SAVE CORRUPTED', level: 3, image: img(2), corrupted: true, stats: [['???', 'playtime'], ['??', 'followers'], ['ERR', 'avatars']], achievements: ['47 compiler errors'], respawn: '' },
  { title: 'The first real edit', date: '2023 · Unity', level: 7, image: img(3), stats: [['640h', 'playtime'], ['310', 'followers'], ['1', 'avatars']], achievements: ['PhysBones tamed', 'Custom shader', 'New face'], respawn: 'Respawns with new hair. Flips it. Very proud.' },
  { title: '1,000 of you', date: '2023 · milestone', level: 12, image: img(4), stats: [['1.2k h', 'playtime'], ['1,000', 'followers'], ['2', 'avatars']], achievements: ['First thousand', 'First photo set', 'Screamed into pillow'], respawn: 'Respawns mid-jump, arms up.' },
  { title: 'The family grows', date: '2024 · six of them', level: 18, image: img(5), stats: [['2.1k h', 'playtime'], ['3.4k', 'followers'], ['6', 'avatars']], achievements: ['Party of six', 'Lore written', 'Wardrobe overflow'], respawn: 'Respawns with five little silhouettes behind her.' },
  { title: 'Collabs & streams', date: '2025 · going live', level: 24, image: img(6), stats: [['3.0k h', 'playtime'], ['4.8k', 'followers'], ['6', 'avatars']], achievements: ['First collab', 'First stream', 'Commissions open'], respawn: 'Respawns waving at someone off-screen.' },
  { title: 'Autosave · now', date: 'today · continue ▶', level: 27, image: img(7), stats: [['3.6k h', 'playtime'], ['5.2k', 'followers'], ['6', 'avatars']], achievements: ['You are here', 'Still breaking Unity'], respawn: 'Respawns, turns to you, proud little smile.' },
]

export const TIPS = [
  'Tip: don’t open Unity at 3am.',
  'Tip: always back up before importing a shader.',
  'Tip: PhysBones are not a personality.',
  'Tip: hydrate between uploads.',
]

export const CORRUPT_ERROR =
  'NullReferenceException: Object reference not set\nThe referenced script (Unknown) on this Behaviour is missing!\nMissing Prefab: Reokiy_FINAL_final2 (1).prefab'

export const CORRUPT_CAPTIONS = {
  wrong: 'Respawns… wrong. Very wrong.',
  bonk: 'Smacks the side of the screen. *BONK*',
  fixed: 'Fixed. Totally fixed. Don’t check the console.',
}
