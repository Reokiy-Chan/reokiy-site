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

