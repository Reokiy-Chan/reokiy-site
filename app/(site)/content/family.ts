import { characterAssets, type CharacterImage } from './characters'

export type Personality = 'sit' | 'lie' | 'fall' | 'peek' | 'run' | 'hang'

export interface FamilyMember {
  name: string
  color: 'shiro' | 'scarlet' | 'ruby' | 'sakura' | 'rose'
  height: string
  age: string
  likes: string
  story: string
  /** Her own gallery (from public/images/characters via characters.ts); placeholders for members without a folder. */
  photos: CharacterImage[]
  personality: Personality
  /** One-liner shown next to the chibi in the sheet. */
  habit: string
}

const PHOTOS: CharacterImage[] = ['bg5', 'bg6', 'bg3', 'bg4'].map((n) => ({ src: `/images/journey/${n}.jpg`, w: 1600, h: 900 }))
const STORY = 'Her story goes here. A few lines of lore, who she is and how she joined the family.'
const base = { height: '158 cm', age: '??', likes: 'night walks', story: STORY, photos: PHOTOS }

/** Placeholder content from the mockup; replace with the real family. */
const withPhotos = (m: FamilyMember): FamilyMember => ({ ...m, photos: characterAssets(m.name)?.gallery ?? m.photos })

const MEMBERS: FamilyMember[] = [
  {
    ...base, name: 'Shiro', height: '158 cm', color: 'shiro', personality: 'sit', habit: 'midnight elf :3', age: '24',
    story: 'Shiro is a quiet, mysterious elf with a secretly playful nature. Once a lonely wanderer beneath the moonlight, she found warmth and belonging within the elf family, where she finally felt at home',
    likes: 'Moonlit walks, cuddles, black roses and teasing others'
  },
  {
    ...base, name: 'Scarlet', height: '161 cm', color: 'scarlet', personality: 'sit', habit: 'Crimsom Heart', age: '22',
    story: 'Scarlet is a confident, teasing elf with a soft but possessive side. Beneath her royal, seductive aura hides someone who deeply craves closeness and loyalty. She carries herself like a queen — elegant, dangerous, and impossible to ignore.',
    likes: 'night walks, teasing, attention, cuddles'
  },
  {
    ...base, name: 'Ruby', height: '152 cm', color: 'ruby', personality: 'sit', habit: 'Crimsom Heart', age: '23',
    story: 'Unlike the Crimson Queen, Ruby is a shy, affectionate elf with a mischievous streak. She easily gets flustered but loves making others smile. She joined the elf family seeking warmth and companionship, eventually becoming its little sweetheart.',
    likes: 'Oversized sweaters, cuddles, hot chocolate, headpats and cozy evenings.'
  },
  {
    ...base, name: 'Sakura', height: '155 cm', color: 'sakura', personality: 'sit', habit: 'Crimsom Heart', age: '22',
    story: 'Sakura is a soft-spoken, sensitive elf who often hides behind her oversized sleeves. Despite her melancholic expression, she has a warm heart and a quietly playful personality. She joined the elf family after years of wandering alone, finally finding somewhere she could feel safe and loved.',
    likes: 'Cherry blossoms, rainy nights, sweet treats, gentle affection and stargazing.'
  },
  { ...base, name: 'Rin', color: 'rose', personality: 'run', habit: 'has the zoomies' },
  { ...base, name: 'Hana', color: 'rose', personality: 'hang', habit: 'hangs off ledges for fun' },
]

export const FAMILY: FamilyMember[] = MEMBERS.map(withPhotos)
