// node tools/mascot/share-tex.mjs : outfits reuse many byte-identical textures (skin, makeup, normals). Points every mats.json at ONE url per
// texture, so the browser downloads it once. The files themselves stay in each outfit's tex/ folder, so it can be re-run at any time:
// run it after publishing or re-exporting ANY outfit (a re-export of the owner of a shared texture would leave the others pointing at an old name).
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'

const root = 'public/mascot'
const lead = ['serene', 'white', 'ymarine', 'shark', 'sdive', 'gfoxy'] // seen first on the site: they own what they share
const outfits = readdirSync(root).filter((o) => existsSync(`${root}/${o}/mats.json`))
outfits.sort((a, b) => ((lead.indexOf(a) + 99) % 99) - ((lead.indexOf(b) + 99) % 99) || a.localeCompare(b))
const owner = new Map()
let saved = 0
for (const o of outfits) {
  const seen = new Set()
  const file = `${root}/${o}/mats.json`
  const mats = JSON.parse(readFileSync(file, 'utf8'), (k, v) => {
    if (k !== 'tex' || typeof v !== 'string' || !v) return v
    const name = basename(v)
    const buf = readFileSync(`${root}/${o}/tex/${name}`)
    const h = createHash('sha1').update(buf).digest('hex')
    if (!owner.has(h)) owner.set(h, { o, name })
    const w = owner.get(h)
    if (w.o === o) return `tex/${w.name}`
    if (!seen.has(h)) { seen.add(h); saved += buf.length }
    return `../${w.o}/tex/${w.name}`
  })
  writeFileSync(file, JSON.stringify(mats))
}
console.log(`${outfits.length} outfits, ${(saved / 1048576).toFixed(1)} MB of repeated downloads gone`)
