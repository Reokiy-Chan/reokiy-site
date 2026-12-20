import { NextResponse } from 'next/server'
import { mkdirSync, readdirSync, writeFileSync } from 'fs'
import path from 'path'
import { initFlags } from '../status'
import { studioGuard, readText } from '../guard'

// Dev only: writes an edited clip to public/anim/ready/<name>.json
export async function POST(req: Request) {
  const blocked = studioGuard(req)
  if (blocked) return blocked
  const text = await readText(req)
  if (text === null) return NextResponse.json({ error: 'too large' }, { status: 413 })
  let parsed: { name?: string; data?: { frames?: number; q?: unknown } } | null = null
  try { parsed = JSON.parse(text) } catch {}
  const { name, data } = parsed ?? {}
  if (!name || !/^[\w.+\- ]{1,80}$/.test(name) || name.includes('..')) return NextResponse.json({ error: 'nombre no válido' }, { status: 400 })
  if (!data || typeof data.frames !== 'number' || !data.q) return NextResponse.json({ error: 'datos no válidos' }, { status: 400 })
  const dir = path.join(/* turbopackIgnore: true */ process.cwd(), 'public', 'anim', 'ready')
  mkdirSync(dir, { recursive: true })
  // Windows file names ignore case: «idle» would silently overwrite «Idle»
  const clash = readdirSync(dir).find((f) => f.toLowerCase() === (name + '.json').toLowerCase() && f !== name + '.json')
  if (clash) return NextResponse.json({ error: `ya existe «${clash.replace(/\.json$/, '')}» (el sistema no distingue mayúsculas): usa otro nombre` }, { status: 409 })
  initFlags() // clips that already existed stay marked ready; this new one starts unmarked
  const file = path.join(dir, name + '.json')
  writeFileSync(file, JSON.stringify(data))
  return NextResponse.json({ ok: true, path: `public/anim/ready/${name}.json` })
}
