export interface CommissionTier {
  name: string
  price: number
  blurb: string
  includes: string[]
}

export const COMMISSION_TIERS: CommissionTier[] = [
  {
    name: 'Photo set',
    price: 25,
    blurb: '5 edited shots, your world or mine.',
    includes: ['5 edited photos, up to 4K', 'your world or one of mine', '1 outfit + 2 poses you pick', 'ready in about a week'],
  },
  {
    name: 'Custom avatar',
    price: 40,
    blurb: 'Built from scratch on a base you pick. Add complements à la carte.',
    includes: ['outfits and toggles, built on your base', 'complements à la carte, from €1 (physics, sounds, lighting)', 'shader setup (Poiyomi / lilToon)', 'upload-ready package'],
  },
  {
    name: 'Custom video',
    price: 60,
    blurb: 'Short clip, your idea, my avatar.',
    includes: ['15 to 60 s clip, 1080p', 'your script or mine', 'music and basic edit', 'ready in 2 to 3 weeks'],
  },
]

/** Mascot captions (visible only with ?mockup). */
export const TAG_CAPTIONS = ['Holds up a camera, strikes a pose.', 'Pulls out a tiny wrench, very serious.', 'Holds a clapperboard. *clack*']
export const BELL_CAPTIONS = ['Pops up: "coming!"', '"…one sec!"', '"I SAID one sec."', 'Eye twitch. Slow inhale.']
export const SIGN_CAPTIONS = { closed: 'Flips the sign herself and pulls on a sleep mask.', open: 'Yawns, flips it back. "Okay okay, open."' }
export const COMM_IDLE_CAPTION = 'Leans on the counter, chin in hands.'
