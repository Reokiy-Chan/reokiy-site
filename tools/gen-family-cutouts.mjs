// Uniform cut-outs for the family strips: trim to the figure, same body height, feet on the same baseline,
// brightness pulled toward a common level. Originals in public/images/familyPortraits are untouched.
// Run: node tools/gen-family-cutouts.mjs
import sharp from 'sharp'
const SRC = 'public/images/familyPortraits/'
const MAP = { scarlet: '21-29-35', shiro: '21-28-48', sakura: '21-30-35', mascot: '18-46-26', kurumi: 'Kurumi_cutout' }
import fs from 'node:fs'
const files = fs.readdirSync(SRC)
const W = 600, H = 1200, BODY = 1150, TARGET = 0.30
for (const [id, key] of Object.entries(MAP)) {
  const f = files.find((x) => x.includes(key))
  const trimmed = await sharp(SRC + f).trim({ threshold: 5 }).toBuffer()
  const fig = await sharp(trimmed).resize({ height: BODY, width: W - 30, fit: 'inside' }).toBuffer({ resolveWithObject: true })
  // mean luma of the opaque pixels
  const { data, info } = await sharp(fig.data).raw().toBuffer({ resolveWithObject: true })
  let s = 0, n = 0
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 200) { s += (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255; n++ }
  const k = Math.max(0.85, Math.min(1.7, TARGET / (s / n)))
  const lit = await sharp(fig.data).modulate({ brightness: k }).toBuffer()
  await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: lit, left: Math.round((W - fig.info.width) / 2), top: H - 14 - fig.info.height }])
    .webp({ quality: 84, alphaQuality: 90 }).toFile(`public/images/family/cut/${id}.webp`)
  console.log(id, 'luma', (s / n).toFixed(3), 'k', k.toFixed(2), fig.info.width + 'x' + fig.info.height)
}
