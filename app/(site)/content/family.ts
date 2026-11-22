export type Personality = 'sit' | 'lie' | 'fall' | 'peek' | 'run' | 'hang'

export interface FamilyMember {
  name: string
  color: 'straw' | 'lilac' | 'amber' | 'dusk' | 'rose'
  height: string
  age: string
  likes: string
  story: string
  photos: string[]
  personality: Personality
  /** One-liner shown next to the chibi in the sheet. */
  habit: string
}

const PHOTOS = ['/images/journey/bg5.jpg', '/images/journey/bg6.jpg', '/images/journey/bg3.jpg', '/images/journey/bg4.jpg']
const STORY = 'Her story goes here. A few lines of lore, who she is and how she joined the family.'
const base = { height: '158 cm', age: '??', likes: 'night walks', story: STORY, photos: PHOTOS }

/** Placeholder content from the mockup; replace with the real family. */
export const FAMILY: FamilyMember[] = [
  { ...base, name: 'Airi', color: 'straw', personality: 'sit', habit: 'sits on everything' },
  { ...base, name: 'Mira', color: 'lilac', personality: 'lie', habit: 'naps on the photos. always.' },
  { ...base, name: 'Noa', color: 'amber', personality: 'fall', habit: 'falls in. trips. gets up. repeat.' },
  { ...base, name: 'Yuki', color: 'dusk', personality: 'peek', habit: 'too shy to come out' },
  { ...base, name: 'Rin', color: 'rose', personality: 'run', habit: 'has the zoomies' },
  { ...base, name: 'Hana', color: 'rose', personality: 'hang', habit: 'hangs off ledges for fun' },
]
