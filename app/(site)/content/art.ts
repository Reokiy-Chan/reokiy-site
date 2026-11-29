// One place to ask for real character art (web-sized WebPs from characters.ts, ~50 KB each, never the 4K originals).
// Use it wherever a mockup used a placeholder photo: thumbnails, example images, covers, backdrops.
import { CHARACTERS, type CharacterImage } from './characters'

/** Every gallery image, interleaved one character at a time so neighbours never repeat a face. */
export const ART: CharacterImage[] = (() => {
  const g = Object.values(CHARACTERS).map((c) => c.gallery)
  const out: CharacterImage[] = []
  for (let i = 0; g.some((x) => i < x.length); i++) for (const x of g) if (i < x.length) out.push(x[i])
  return out
})()

/** The i-th image (wraps around). */
export const art = (i: number): string => ART[((i % ART.length) + ART.length) % ART.length].src

/** n images starting at `from`, as urls. */
export const artList = (n: number, from = 0): string[] => Array.from({ length: n }, (_, k) => art(from + k))
