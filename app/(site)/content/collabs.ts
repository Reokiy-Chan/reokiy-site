import { art } from './art'

/** Only two kinds exist on the board: photo shoot and video. */
export type CollabKind = 'photo shoot' | 'video'

export interface Collaborator {
  name: string
  handle: string
  kind: CollabKind
  avatar: string
  links: { label: string; href: string }[]
  /** How many collabs together, and since when (the sticky note). */
  times: number
  since: number
  /** Her handwritten one-liner on the sticky note. The heart of the board: needs real copy. */
  note: string
  /** Reserved: id of the 3D hat she throws on this person (the detective hat model comes later). Nothing reads it yet. */
  hat?: string
}

export const KINDS: CollabKind[] = ['photo shoot', 'video']
export const KIND_PLURAL: Record<CollabKind, string> = { 'photo shoot': 'photo shoots', video: 'videos' }

// PLACEHOLDERS (names, handles, notes and links are invented in the mockup): replace with the real collaborators.
// The board pins the first 12 around her photo; the "everyone" drawer and the phone list take any number.
const NAMES = ['mochi', 'kuro', 'yuzu', 'lumi', 'peach', 'nyx', 'sora', 'bunbun', 'hana', 'vex', 'kiri', 'momo', 'rin', 'tofu', 'juniper', 'ash', 'pip', 'nekomata', 'cinder', 'plum', 'koi', 'waffles', 'echo', 'saffron']
const SOCIALS = [['x', 'twitch'], ['x', 'youtube'], ['fansly'], ['x', 'discord'], ['x'], ['youtube', 'x'], ['twitch'], ['x', 'fansly']]
const NOTES = ['best lighting she ever stole', 'edits faster than she blinks', 'shot till 4am. every time', 'the rooftop set ♡', 'brought snacks to a 6h shoot', 'the blooper reel is longer than the video', 'laughed so hard the mic clipped', 'found the best angle first', 'the pastel set. iconic', 'music video, take 47', 'owes her a rematch', 'made the rain shader', 'the mirror shot. you know the one', 'still has the outtakes', 'co-directed chaos, 10/10', 'cozy cabin set', 'first ever collab ♡', 'cried at the ending. both of them', 'the karaoke incident', 'spooky shoot. she screamed', 'late night photo walk', 'one take. one!', 'one more take, she said. twelve takes later', 'lent her a hat (this hat)']

export const COLLABORATORS: Collaborator[] = NAMES.map((n, i) => ({
  name: n,
  handle: '@' + n + (i % 3 ? '.vr' : ''),
  kind: KINDS[i % KINDS.length],
  avatar: art(i * 4 + 1),
  links: SOCIALS[i % SOCIALS.length].map((label) => ({ label, href: '#' })),
  times: 1 + ((i * 7) % 5),
  since: 2023 + (i % 3),
  note: NOTES[i],
}))
