// What a game is playing for. The code already decided the reward (server side, consumed once); this only dresses it for the show.
//
// ctx.prize (what every game's mount(host, { prize, img }) receives):
//   id    the reward type ('image' | 'link' | 'text' | 'fansly')
//   code  the code the visitor typed, upper case (the safe turns it into its combo)
//   seed  FNV-1a of the code: a game's own rng seed, so a run is reproducible
//   name  the reward title, shortened to fit a slip or a sticker
//   img   URL of the picture the game shows. image reward: the real image. other rewards: a data URL of a themed
//         card drawn here (wine card, big heart, type chip, the title), 4:5 like a photo, so every game works unchanged
// ctx.img is that same picture already loaded (an HTMLImageElement; .failed = true when it did not load, games then draw a plain rose block).

export interface Prize {
  id: string
  code: string
  seed: number
  name: string
  img: string
  title: string
}

export const hashCode = (code: string): number => {
  let h = 2166136261
  for (let i = 0; i < code.length; i++) {
    h ^= code.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

const short = (s: string, n = 26) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s)
const CHIP: Record<string, string> = { link: 'link ↗', text: 'a note', fansly: 'fansly code', image: 'photo', vrcplus: 'vrchat plus' }

/** The themed card for rewards that have no picture: palette --rose / --pink / --cherry on wine, 4:5. */
export function prizeCard(title: string, type: string, fd: string, fb: string): string {
  const W = 400
  const H = 500
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const c = cv.getContext('2d')
  if (!c) return ''
  c.fillStyle = '#5c1028'
  c.fillRect(0, 0, W, H)
  c.save()
  c.strokeStyle = 'rgba(240,160,184,.10)'
  c.lineWidth = 10
  for (let x = -H; x < W + H; x += 20) {
    c.beginPath()
    c.moveTo(x, 0)
    c.lineTo(x + H, H)
    c.stroke()
  }
  c.restore()
  // big heart, offset like a sticker
  c.save()
  c.translate(W / 2, 200)
  c.rotate(-0.08)
  c.fillStyle = '#6b0010'
  c.beginPath()
  c.save()
  c.translate(0, 10)
  const hp = (x: number, y: number, s: number) => {
    c.moveTo(x, y + s * 0.9)
    c.bezierCurveTo(x - s * 1.25, y + s * 0.05, x - s * 0.95, y - s * 1.05, x, y - s * 0.42)
    c.bezierCurveTo(x + s * 0.95, y - s * 1.05, x + s * 1.25, y + s * 0.05, x, y + s * 0.9)
  }
  hp(0, 0, 118)
  c.fill()
  c.restore()
  c.fillStyle = '#f0a0b8'
  c.beginPath()
  hp(0, 0, 118)
  c.fill()
  c.fillStyle = 'rgba(255,255,255,.28)'
  c.beginPath()
  c.ellipse(-60, -62, 26, 14, -0.7, 0, 7)
  c.fill()
  c.restore()
  // type chip
  c.font = `700 22px ${fb}`
  const chip = (CHIP[type] ?? type).toUpperCase()
  const cw = c.measureText(chip).width + 36
  c.fillStyle = '#fde8ef'
  c.beginPath()
  c.roundRect(24, 24, cw, 40, 20)
  c.fill()
  c.fillStyle = '#12030c'
  c.textBaseline = 'middle'
  c.fillText(chip, 42, 45)
  // title
  c.fillStyle = '#fde8ef'
  c.textBaseline = 'alphabetic'
  c.font = `900 44px ${fd}`
  const words = title.split(/\s+/)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w
    if (c.measureText(t).width > W - 56 && cur) {
      lines.push(cur)
      cur = w
    } else cur = t
  }
  lines.push(cur)
  const shown = lines.slice(0, 3)
  if (lines.length > 3) shown[2] = shown[2].replace(/\s*\S*$/, '') + '…'
  const y0 = 392 - (shown.length - 1) * 46
  shown.forEach((l, i) => c.fillText(l, 28, y0 + i * 46))
  return cv.toDataURL('image/png')
}

export function makePrize(opts: { type: string; code: string; title: string; image?: string | null; fd: string; fb: string }): Prize {
  const code = opts.code.trim().toUpperCase()
  const img = opts.type === 'image' && opts.image ? opts.image : prizeCard(opts.title, opts.type, opts.fd, opts.fb)
  return { id: opts.type, code, seed: hashCode(code), name: short(opts.title), img, title: opts.title }
}
