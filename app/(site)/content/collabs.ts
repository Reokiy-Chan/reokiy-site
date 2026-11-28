import { art } from './art'

export interface Collaborator {
  name: string
  handle: string
  kind: string
  avatar: string
  links: { label: string; href: string }[]
}

/** Bubble layout inside the cloud: [x %, y %, diameter px]. One entry per collaborator. */
export const SPOTS: [number, number, number][] = [
  [22, 48, 96], [33, 28, 80], [44, 50, 110], [55, 30, 84], [66, 46, 100], [77, 40, 76],
  [30, 68, 72], [50, 74, 80], [70, 68, 74], [38, 40, 60], [60, 58, 62], [84, 58, 66],
  [26, 32, 58], [46, 20, 64], [64, 18, 66], [80, 24, 60], [16, 58, 58], [88, 42, 54],
  [56, 44, 50], [40, 62, 54], [74, 54, 50], [52, 34, 48], [34, 54, 46], [62, 72, 52],
]

const KINDS = ['photo shoot', 'video', 'stream', 'world']
const SOCIALS = [['X', 'Twitch'], ['X', 'YouTube'], ['Fansly'], ['X', 'Discord'], ['X'], ['YouTube', 'X'], ['Twitch'], ['X', 'Fansly']]
const IMGS = [5, 6, 3, 4, 1, 2, 7]


/** Placeholders until the real collaborators are filled in. */
export const COLLABORATORS: Collaborator[] = SPOTS.map((_, i) => ({
  name: `Friend ${i + 1}`,
  handle: `@friend${i + 1}`,
  kind: KINDS[i % KINDS.length],
  avatar: art(IMGS[i % IMGS.length] + i * 3),
  links: SOCIALS[i % SOCIALS.length].map((label) => ({ label, href: '#' })),
}))

export const COLLAB_CAPTIONS = [
  'Walks in, humming.',
  'Stops. Finger on chin… hmm.',
  'Little thoughts pop out of her head…',
  '…and the cloud inflates!',
  'Friends pop in one by one. Hover them ♡',
]
export const COLLAB_CHIPS = ['scroll ↓', 'thinking…', 'thinking…', '✧', 'hover a bubble']
