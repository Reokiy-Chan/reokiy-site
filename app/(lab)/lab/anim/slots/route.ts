import { NextResponse } from 'next/server'
import { mkdirSync, writeFileSync } from 'fs'
import path from 'path'
import { studioGuard, readText } from '../guard'

// Dev only: public/anim/slots.json maps a place on the site (a mascot pose) to a saved clip: { pose: { clip, loop } }
const file = () => path.join(/* turbopackIgnore: true */ process.cwd(), 'public', 'anim', 'slots.json')

export async function POST(req: Request) {
  const blocked = studioGuard(req)
  if (blocked) return blocked
  const text = await readText(req, 1024 * 1024)
  if (text === null) return NextResponse.json({ error: 'too large' }, { status: 413 })
  let data: Record<string, { mode?: unknown; shared?: unknown; variants?: Record<string, unknown>[] }> = {}
  try { data = JSON.parse(text) } catch { return NextResponse.json({ error: 'bad json' }, { status: 400 }) }
  const SHOTS = ['full', 'bust', 'face', 'legs', 'glass']
  const clean = (v: Record<string, unknown>) => {
    const o: Record<string, unknown> = {}
    if (typeof v.clip === 'string' && /^[\w.+\- ]{1,80}$/.test(v.clip)) o.clip = v.clip
    if (v.loop) o.loop = true
    if (v.off === true) o.off = true
    if (typeof v.shot === 'string' && SHOTS.includes(v.shot)) o.shot = v.shot
    if (v.layer === 'over' || v.layer === 'under') o.layer = v.layer
    for (const n of ['zoom', 'dx', 'dy', 'yaw', 'weight']) if (typeof v[n] === 'number' && Number.isFinite(v[n])) o[n] = v[n]
    return o
  }
  const out: Record<string, { mode: string; shared?: true; variants: Record<string, unknown>[] }> = {}
  for (const [k, v] of Object.entries(data ?? {})) {
    if (!/^\w{1,40}(@[\w:\-]{1,60})?$/.test(k) || !v || !Array.isArray(v.variants)) continue
    // an empty variant is kept (a freshly added one the user has not filled in yet)
    out[k] = { mode: v.mode === 'cycle' ? 'cycle' : 'random', variants: v.variants.slice(0, 24).map(clean), ...(v.shared === true ? { shared: true as const } : {}) }
  }
  mkdirSync(path.dirname(file()), { recursive: true })
  writeFileSync(file(), JSON.stringify(out, null, 1))
  return NextResponse.json({ ok: true })
}
