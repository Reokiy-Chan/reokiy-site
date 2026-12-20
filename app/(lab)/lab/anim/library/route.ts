import { NextResponse } from 'next/server'
import { mkdirSync, writeFileSync } from 'fs'
import path from 'path'
import { studioGuard, readText } from '../guard'
import { cleanLib } from '../library'

// Dev only: saves public/anim/library.json (the studio folders). The whole state is sent and validated here.
export async function POST(req: Request) {
  const blocked = studioGuard(req)
  if (blocked) return blocked
  const text = await readText(req, 512 * 1024)
  if (text === null) return NextResponse.json({ error: 'too large' }, { status: 413 })
  let data: unknown
  try { data = JSON.parse(text) } catch { return NextResponse.json({ error: 'bad json' }, { status: 400 }) }
  const file = path.join(/* turbopackIgnore: true */ process.cwd(), 'public', 'anim', 'library.json')
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, JSON.stringify(cleanLib(data), null, 1))
  return NextResponse.json({ ok: true })
}
