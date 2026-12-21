import { NextResponse } from 'next/server'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'fs'
import path from 'path'
import { studioGuard, readText } from '../guard'
import { CLIP_NAME, cleanLib } from '../library'
import { readFlags, writeFlags } from '../status'

// Dev only: deletes a «ready» clip. The file is MOVED to .anim-trash/ (outside public/, never deployed), so a mistake can be undone by moving it back.
// Slots that used it lose the clip (their framing stays); its marks in status / flags / library go too.
const A = (f: string) => path.join(/* turbopackIgnore: true */ process.cwd(), 'public', 'anim', f)
const readJson = (f: string): unknown => { try { return JSON.parse(readFileSync(A(f), 'utf8')) } catch { return null } }

export async function POST(req: Request) {
  const blocked = studioGuard(req)
  if (blocked) return blocked
  const text = await readText(req, 2048)
  let name = ''
  try { name = (JSON.parse(text ?? '') as { name?: string }).name?.trim() ?? '' } catch {}
  if (!CLIP_NAME.test(name) || name.includes('..')) return NextResponse.json({ error: 'nombre no válido' }, { status: 400 })
  const trash = path.join(/* turbopackIgnore: true */ process.cwd(), '.anim-trash')
  mkdirSync(trash, { recursive: true })
  let moved = 0
  for (const e of ['.json', '.glb']) {
    const f = A(path.join('ready', name + e))
    if (existsSync(f)) { renameSync(f, path.join(/* turbopackIgnore: true */ trash, `${name}.${Date.now()}${e}`)); moved++ }
  }
  if (!moved) return NextResponse.json({ error: 'esa animación no existe' }, { status: 404 })

  const slots = readJson('slots.json') as Record<string, { variants?: { clip?: string }[]; clip?: string }> | null
  if (slots) {
    for (const s of Object.values(slots)) {
      if (s?.clip === name) delete s.clip
      for (const v of s?.variants ?? []) if (v?.clip === name) delete v.clip
    }
    writeFileSync(A('slots.json'), JSON.stringify(slots, null, 1))
  }
  const ok = readFlags()
  if (ok) writeFlags(ok.filter((n) => n !== name))
  const fl = readJson('flags.json') as { disabledClips?: Record<string, true>; review?: Record<string, unknown> } | null
  if (fl) {
    if (fl.disabledClips) delete fl.disabledClips[name]
    if (fl.review) delete fl.review['clip:' + name]
    writeFileSync(A('flags.json'), JSON.stringify(fl, null, 1))
  }
  const lib = cleanLib(readJson('library.json'))
  if (lib.clips[name]) { delete lib.clips[name]; writeFileSync(A('library.json'), JSON.stringify(lib, null, 1)) }
  return NextResponse.json({ ok: true })
}
