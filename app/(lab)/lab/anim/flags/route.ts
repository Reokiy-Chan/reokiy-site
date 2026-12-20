import { NextResponse } from 'next/server'
import { mkdirSync, writeFileSync } from 'fs'
import path from 'path'
import { studioGuard, readText } from '../guard'

// Dev only: public/anim/flags.json = { disabledClips: { clip: true }, disabledGags: { gagId: true }, review: { id: { note, at } } }.
// The studio sends the whole state; every id and length is validated here. «Published» = what production reads, like slots.json.
const file = () => path.join(/* turbopackIgnore: true */ process.cwd(), 'public', 'anim', 'flags.json')
const CLIP = /^[\w.+\- ]{1,80}$/ // same as save / slots
const ID = /^[\w:.+\-]{1,100}$/ // pose:<id> gag:<id> var:<pose>:<n> clip:<name> · <section>:<act> · gag:<id>
const MAX = 3000

export async function POST(req: Request) {
  const blocked = studioGuard(req)
  if (blocked) return blocked
  const text = await readText(req, 512 * 1024)
  if (text === null) return NextResponse.json({ error: 'too large' }, { status: 413 })
  let data: Record<string, unknown> | null = null
  try { data = JSON.parse(text) } catch { return NextResponse.json({ error: 'bad json' }, { status: 400 }) }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return NextResponse.json({ error: 'bad json' }, { status: 400 })
  const rec = (v: unknown): [string, unknown][] => (v && typeof v === 'object' && !Array.isArray(v) ? Object.entries(v as object).slice(0, MAX) : [])
  const out = { disabledClips: {} as Record<string, true>, disabledGags: {} as Record<string, true>, review: {} as Record<string, { note: string; at: number }> }
  for (const [k, v] of rec(data.disabledClips)) if (v === true && CLIP.test(k)) out.disabledClips[k] = true
  for (const [k, v] of rec(data.disabledGags)) if (v === true && ID.test(k)) out.disabledGags[k] = true
  for (const [k, v] of rec(data.review)) {
    // review ids carry clip names, which may hold spaces: «clip:<name>» is checked against the clip pattern
    const okId = k.startsWith('clip:') ? CLIP.test(k.slice(5)) : ID.test(k)
    const n = v as { note?: unknown; at?: unknown } | null
    if (!okId || !n || typeof n !== 'object') continue
    const note = typeof n.note === 'string' ? n.note.replace(/[\r\n]+/g, ' ').trim().slice(0, 200) : ''
    const at = typeof n.at === 'number' && Number.isFinite(n.at) ? Math.round(n.at) : Date.now()
    out.review[k] = { note, at }
  }
  mkdirSync(path.dirname(file()), { recursive: true })
  writeFileSync(file(), JSON.stringify(out, null, 1))
  return NextResponse.json({ ok: true })
}
