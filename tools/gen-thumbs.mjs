// node tools/gen-thumbs.mjs : 480 px copies of the family photos (NN-480.webp) for every place that shows them small, and a 320 px logo.
// Run after tools/gen-characters.mjs (the thumbnails carry its watermark).
import { readdirSync } from 'node:fs'
import sharp from 'sharp'

const root = 'public/images/family'
let n = 0
for (const d of readdirSync(root, { withFileTypes: true })) {
  if (!d.isDirectory() || d.name === 'cut') continue
  for (const f of readdirSync(`${root}/${d.name}`)) {
    if (!/^\d+\.webp$/.test(f)) continue
    await sharp(`${root}/${d.name}/${f}`).resize(480, 480, { fit: 'inside' }).webp({ quality: 74 }).toFile(`${root}/${d.name}/${f.replace('.webp', '-480.webp')}`)
    n++
  }
}
await sharp('public/images/logo-1024.webp').resize(320).webp({ quality: 82 }).toFile('public/images/logo-320.webp')
console.log(n, 'thumbs')
