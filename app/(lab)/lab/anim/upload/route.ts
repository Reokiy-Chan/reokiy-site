import { NextResponse } from 'next/server'
import { mkdirSync, writeFileSync } from 'fs'
import path from 'path'
import { studioGuard, readText } from '../guard'

// Dev only: stores a raw Json2Anim take in public/anim/raw/<name>.json; the Unity watcher converts it from there.
export async function POST(req: Request) {
  const blocked = studioGuard(req, 64 * 1024 * 1024)
  if (blocked) return blocked
  const name = (new URL(req.url).searchParams.get('name') ?? '').replace(/\.json$/i, '')
  if (!/^[\w.+\- ]{1,80}$/.test(name) || name.includes('..')) return NextResponse.json({ error: 'nombre no válido' }, { status: 400 })
  const text = await readText(req, 64 * 1024 * 1024)
  if (text === null) return NextResponse.json({ error: 'too large' }, { status: 413 })
  if (!text.slice(0, 4096).includes('"curves"')) return NextResponse.json({ error: 'no es una toma de Json2Anim' }, { status: 400 })
  const dir = path.join(/* turbopackIgnore: true */ process.cwd(), 'public', 'anim', 'raw')
  mkdirSync(dir, { recursive: true })
  writeFileSync(path.join(dir, name + '.json'), text)
  return NextResponse.json({ ok: true })
}
