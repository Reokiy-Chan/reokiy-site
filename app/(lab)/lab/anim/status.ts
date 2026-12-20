import { existsSync, readdirSync, readFileSync, writeFileSync } from 'fs'
import path from 'path'

// public/anim/status.json = names of the clips the user marked "ready" by hand (only those are offered for places on the site).
// Missing file = nothing was ever marked: every clip already in ready/ counts as ready; the first save creates it from them.
const file = () => path.join(/* turbopackIgnore: true */ process.cwd(), 'public', 'anim', 'status.json')
export const readyNames = () => {
  const d = path.join(/* turbopackIgnore: true */ process.cwd(), 'public', 'anim', 'ready')
  return existsSync(d) ? readdirSync(d).filter((f) => /\.json$/i.test(f)).map((f) => f.replace(/\.json$/i, '')) : []
}
export const readFlags = (): string[] | null => {
  try {
    return JSON.parse(readFileSync(file(), 'utf8')) as string[]
  } catch {
    return null
  }
}
export const writeFlags = (names: string[]) => writeFileSync(file(), JSON.stringify([...new Set(names)].sort(), null, 1))
/** Called before a new clip file is written, so only the clips that already existed stay marked. */
export const initFlags = () => {
  if (readFlags() === null) writeFlags(readyNames())
}
