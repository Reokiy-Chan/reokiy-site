/** Default outfit; the only place to change it. */
export const MASCOT_OUTFIT = 'serene'
/** Site build of the model: airi.glb minus the unused morph targets (tools/mascot/make-lite-glb.py). The studio still loads airi.glb. */
export const MASCOT_GLB = 'airi.lite.glb'
export const mascotBase = (o: string) => `/mascot/${o}/`
/**
 * Hair physics exported from Unity (tools/unity/PhysBoneExport.cs), a file inside mascotBase(outfit). null = no request at all
 * and the by-name fallback in physmap.ts. Once public/mascot/serene/physbones.json exists, set it to 'physbones.json'.
 */
export const MASCOT_PHYS: string | null = 'physbones.json'
