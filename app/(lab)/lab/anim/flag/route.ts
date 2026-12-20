import { NextResponse } from 'next/server'
import { initFlags, readFlags, writeFlags } from '../status'
import { studioGuard, readText } from '../guard'

// Dev only: mark / unmark a clip as ready by hand.
export async function POST(req: Request) {
  const blocked = studioGuard(req)
  if (blocked) return blocked
  const text = await readText(req, 64 * 1024)
  if (text === null) return NextResponse.json({ error: 'too large' }, { status: 413 })
  let parsed: { name?: string; ready?: boolean } | null = null
  try { parsed = JSON.parse(text) } catch {}
  const { name, ready } = parsed ?? {}
  if (!name || !/^[\w.+\- ]{1,80}$/.test(name)) return NextResponse.json({ error: 'nombre no válido' }, { status: 400 })
  initFlags()
  const cur = readFlags() ?? []
  writeFlags(ready ? [...cur, name] : cur.filter((n) => n !== name))
  return NextResponse.json({ ok: true })
}
