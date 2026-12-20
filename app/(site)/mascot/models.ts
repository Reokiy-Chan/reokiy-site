/** Every published model (public/mascot/<slug>), who it belongs to and what to call it. Each mascot has her own base and her own outfits; they never mix. */
export interface OutfitDef { slug: string; label: string }

/** Outfits per family member (names as in content/family.ts). A member without an entry has no 3D model yet. */
export const FAMILY_OUTFITS: Record<string, OutfitDef[]> = {
  Scarlet: [{ slug: 'serene', label: 'serene' }],
  Shiro: [
    { slug: 'white', label: 'cow hoodie' },
    { slug: 'wyuwaku', label: 'yuwaku summer' },
    { slug: 'wspike', label: 'spike' },
    { slug: 'wsuccubus', label: 'succubus' },
  ],
  Sakura: [
    { slug: 'ymarine', label: 'marine kiss' },
    { slug: 'ysucc', label: 'succubus' },
    { slug: 'ylatex', label: 'street latex' },
    { slug: 'ydelivery', label: 'delivery' },
    { slug: 'yblackpink', label: 'black pink' },
  ],
  Kurumi: [{ slug: 'shark', label: 'shark pajamas' }],
}

/** The two giveaway avatars shown on the commissions page. */
export const GIVEAWAY_MODELS = ['gskirt', 'gfoxy']

/** All of them: the loader preloads (downloads, builds and uploads) the ones its site shows (stage.ts), so swapping models is instant. */
export const ALL_MODELS: string[] = [...new Set([...Object.values(FAMILY_OUTFITS).flat().map((o) => o.slug), ...GIVEAWAY_MODELS])]
