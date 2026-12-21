// The visible mark on every published photo. The clean masters stay in art/ (encrypted) and are always the source, so running a generator twice never marks twice.
//   import { mark } from './watermark.mjs'      sharp overlays for a w x h picture
//   node tools/watermark.mjs                    remakes public/images/bg from art/bg (hero and page backdrops: corner mark only)
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'
import sharp from 'sharp'

const LOGO = 'art/logo.webp' // transparent, trimmed
const TEXT = 'reokiy.com'
/** The logo at `width`, `alpha` 0..1. */
const logo = async (width, alpha) => {
  const { data, info } = await sharp(LOGO).resize({ width: Math.round(width) }).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  for (let i = 3; i < data.length; i += 4) data[i] = Math.round(data[i] * alpha)
  return { input: await sharp(data, { raw: info }).png().toBuffer(), w: info.width, h: info.height }
}
/** Overlays for a w x h picture: her logo with the address under it in the corner, and (photos) a faint one across the middle that cropping cannot remove. */
export async function mark(w, h, { centre = true } = {}) {
  const s = Math.min(w, h)
  const lw = s * (centre ? 0.19 : 0.11)
  const inset = s * (centre ? 0.025 : 0.06) // backdrops are cropped to the window: further from the edge
  const t = lw * 0.17
  const c = await logo(lw, centre ? 0.92 : 0.7)
  const x = Math.round(w - inset - c.w)
  const y = Math.round(h - inset - t * 1.15 - c.h)
  const text = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${c.w}" height="${Math.ceil(t * 1.4)}"><text x="50%" y="${t}" font-family="Arial, sans-serif" font-weight="800" font-size="${t}" text-anchor="middle" fill="#fff" stroke="#2a0614" stroke-width="${t * 0.16}" stroke-opacity=".6" paint-order="stroke" opacity="${centre ? 0.9 : 0.7}">${TEXT}</text></svg>`)
  const out = [{ input: c.input, left: x, top: y }, { input: text, left: x, top: y + c.h }]
  if (centre) {
    const m = await logo(s * 0.5, 0.2)
    out.unshift({ input: m.input, left: Math.round((w - m.w) / 2), top: Math.round(h > w ? h * 0.68 - m.h / 2 : (h - m.h) / 2) }) // portraits: below the face
  }
  return out
}
/** Resizes to fit `long` and marks it. */
export async function marked(src, long, opts) {
  const { data, info } = await sharp(src).resize({ width: long, height: long, fit: 'inside', withoutEnlargement: true }).toBuffer({ resolveWithObject: true })
  return sharp(data).composite(await mark(info.width, info.height, opts))
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const f of fs.readdirSync('art/bg')) await (await marked(`art/bg/${f}`, 1920, { centre: false })).webp({ quality: 80 }).toFile(`public/images/bg/${f}`)
  console.log('backdrops marked')
}
