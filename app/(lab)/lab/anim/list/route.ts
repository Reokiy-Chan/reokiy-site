import { NextResponse } from 'next/server'
import { readdirSync, existsSync, statSync, openSync, readSync, closeSync, readFileSync } from 'fs'
import { createHash } from 'crypto'
import path from 'path'
import { readFlags } from '../status'
import { studioGuard } from '../guard'
import { cleanLib } from '../library'

// Dev only: what /lab/anim shows. stage "ready" = finished clips, "baked" = auto-converted by Unity (not edited yet),
// raw = Json2Anim takes waiting for (or already through) the Unity auto-bake.
const ROOT = path.join(/* turbopackIgnore: true */ process.cwd(), 'public', 'anim')
const EXT = /\.(json|glb)$/i

function sniffRaw(file: string): boolean {
  try {
    const fd = openSync(file, 'r')
    const buf = Buffer.alloc(4096)
    const n = readSync(fd, buf, 0, 4096, 0)
    closeSync(fd)
    return buf.toString('utf8', 0, n).includes('"curves"')
  } catch {
    return false
  }
}

function walk(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else if (e.name.toLowerCase().endsWith('.json')) out.push(p)
  }
  return out
}

// content hash per file (cached by mtime): the studio flags clips that are exact copies of another one
const hashes = new Map<string, { m: number; h: string }>()
const hashOf = (f: string, m: number) => {
  const c = hashes.get(f)
  if (c && c.m === m) return c.h
  const h = createHash('md5').update(readFileSync(f)).digest('hex').slice(0, 10)
  hashes.set(f, { m, h })
  return h
}

// duration + a 24-bar motion profile (how much the whole body moves over time) for the browser tiles; parsed once per file version
const infos = new Map<string, { m: number; i: { secs?: number; frames?: number; spark?: number[] } }>()
const infoOf = (f: string, m: number) => {
  const c = infos.get(f)
  if (c && c.m === m) return c.i
  let i: { secs?: number; frames?: number; spark?: number[] } = {}
  try {
    if (f.toLowerCase().endsWith('.json')) {
      const d = JSON.parse(readFileSync(f, 'utf8')) as { fps?: number; frames?: number; q?: Record<string, number[]> }
      if (d.q && d.frames && d.fps) {
        const F = d.frames
        const per = new Array(F).fill(0)
        for (const a of Object.values(d.q)) {
          const k = a.length / F
          for (let t = 1; t < F; t++) {
            let s = 0
            for (let j = 0; j < k; j++) { const x = a[t * k + j] - a[(t - 1) * k + j]; s += x * x }
            per[t] += Math.sqrt(s)
          }
        }
        const N = 24
        const b = Array.from({ length: N }, (_, n) => { const lo = Math.floor((n * F) / N), hi = Math.max(lo + 1, Math.floor(((n + 1) * F) / N)); let s = 0; for (let t = lo; t < hi; t++) s += per[t] ?? 0; return s / (hi - lo) })
        const mx = Math.max(...b, 1e-9)
        i = { secs: F / d.fps, frames: F, spark: b.map((x) => +(x / mx).toFixed(2)) }
      }
    }
  } catch { /* unreadable: the tile just has no profile */ }
  infos.set(f, { m, i })
  return i
}

function list(stage: 'ready' | 'baked') {
  const dir = path.join(ROOT, stage)
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((f) => EXT.test(f))
    .map((f) => {
      const m = statSync(path.join(dir, f)).mtimeMs
      return { name: f.replace(EXT, ''), url: `/anim/${stage}/${encodeURIComponent(f)}`, stage, mtime: m, hash: hashOf(path.join(dir, f), m), ...infoOf(path.join(dir, f), m) }
    })
    .sort((a, b) => b.mtime - a.mtime)
    .filter((c, _i, all) => !c.url.endsWith('.glb') || !all.some((o) => o.name === c.name && o.url.endsWith('.json')))
}

export async function GET(req: Request) {
  const blocked = studioGuard(req)
  if (blocked) return blocked
  if (!existsSync(ROOT)) return NextResponse.json({ clips: [], raw: [], library: { folders: [], clips: {} } })
  const baked = new Set(list('baked').map((c) => c.name))
  const raw = walk(ROOT)
    .filter((f) => !/[\\/](ready|baked)[\\/]/.test(f))
    .filter(sniffRaw)
    .map((f) => {
      const name = path.basename(f, '.json')
      return { name, folder: path.basename(path.dirname(f)), baked: baked.has(name.replace(/[^\w.+-]/g, '_')), mtime: statSync(f).mtimeMs }
    })
    .sort((a, b) => b.mtime - a.mtime)
  return NextResponse.json({ clips: [...list('ready'), ...list('baked')], raw, flags: readFlags(), library: cleanLib((() => { try { return JSON.parse(readFileSync(path.join(ROOT, 'library.json'), 'utf8')) } catch { return null } })()) })
}

