import { NextResponse } from 'next/server'
import { existsSync, readFileSync, renameSync, writeFileSync } from 'fs'
import path from 'path'
import { studioGuard, readText } from '../guard'
import { CLIP_NAME, cleanLib } from '../library'
import { readFlags, writeFlags } from '../status'

// Dev only: renames a «ready» clip and everything that points at it by name (slots.json, status.json, flags.json, library.json), so nothing on the site breaks.
const A = (f: string) => path.join(/* turbopackIgnore: true */ process.cwd(), 'public', 'anim', f)
const readJson = (f: string): unknown => { try { return JSON.parse(readFileSync(A(f), 'utf8')) } catch { return null } }

export async function POST(req: Request) {
  const blocked = studioGuard(req)
  if (blocked) return blocked
  const text = await readText(req, 4096)
  let b: { from?: string; to?: string } = {}
  try { b = JSON.parse(text ?? '') } catch {}
  const from = b.from?.trim() ?? ''
  const to = b.to?.trim() ?? ''
  if (!CLIP_NAME.test(from) || !CLIP_NAME.test(to) || from.includes('..') || to.includes('..')) return NextResponse.json({ error: 'nombre no válido (letras, números, espacio y . _ + -)' }, { status: 400 })
  if (from === to) return NextResponse.json({ ok: true })
  const ready = (n: string, e: string) => A(path.join('ready', n + e))
  if (!existsSync(ready(from, '.json')) && !existsSync(ready(from, '.glb'))) return NextResponse.json({ error: 'esa animación no existe' }, { status: 404 })
  if (existsSync(ready(to, '.json')) || existsSync(ready(to, '.glb'))) return NextResponse.json({ error: 'ya hay una animación con ese nombre' }, { status: 409 })
  for (const e of ['.json', '.glb']) if (existsSync(ready(from, e))) renameSync(ready(from, e), ready(to, e))

  const slots = readJson('slots.json') as Record<string, { variants?: { clip?: string }[]; clip?: string }> | null
  if (slots) {
    for (const s of Object.values(slots)) {
      if (s?.clip === from) s.clip = to
      for (const v of s?.variants ?? []) if (v?.clip === from) v.clip = to
    }
    writeFileSync(A('slots.json'), JSON.stringify(slots, null, 1))
  }
  const ok = readFlags()
  if (ok) writeFlags(ok.map((n) => (n === from ? to : n)))
  const fl = readJson('flags.json') as { disabledClips?: Record<string, true>; review?: Record<string, unknown> } | null
  if (fl) {
    if (fl.disabledClips?.[from]) { delete fl.disabledClips[from]; fl.disabledClips[to] = true }
    if (fl.review?.['clip:' + from]) { fl.review['clip:' + to] = fl.review['clip:' + from]; delete fl.review['clip:' + from] }
    writeFileSync(A('flags.json'), JSON.stringify(fl, null, 1))
  }
  const lib = cleanLib(readJson('library.json'))
  if (lib.clips[from]) { lib.clips[to] = lib.clips[from]; delete lib.clips[from]; writeFileSync(A('library.json'), JSON.stringify(lib, null, 1)) }
  return NextResponse.json({ ok: true })
}
