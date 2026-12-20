// The clip library: user folders for the studio's browser. public/anim/library.json = { folders: [{ id, name, parent }], clips: { clipName: folderId } }.
// Virtual: the clip files never move (the site refers to clips by name), only this file says where each one is filed.
export type Folder = { id: string; name: string; parent: string | null }
export type Library = { folders: Folder[]; clips: Record<string, string> }
export const emptyLib = (): Library => ({ folders: [], clips: {} })
export const CLIP_NAME = /^[\w.+\- ]{1,80}$/ // same pattern as save / slots / flags
export const FOLDER_ID = /^[\w-]{1,24}$/

/** Cleans anything read from disk or from the studio: unknown parents become root, clips filed in a missing folder become unfiled, cycles are cut. */
export function cleanLib(raw: unknown): Library {
  const r = (raw ?? {}) as { folders?: unknown; clips?: unknown }
  const folders: Folder[] = []
  const seen = new Set<string>()
  for (const f of Array.isArray(r.folders) ? r.folders.slice(0, 500) : []) {
    const o = f as Partial<Folder> | null
    if (!o || typeof o.id !== 'string' || !FOLDER_ID.test(o.id) || seen.has(o.id)) continue
    const name = typeof o.name === 'string' ? o.name.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 40) : ''
    seen.add(o.id)
    folders.push({ id: o.id, name: name || 'Carpeta', parent: typeof o.parent === 'string' ? o.parent : null })
  }
  for (const f of folders) {
    if (f.parent && (!seen.has(f.parent) || f.parent === f.id)) f.parent = null
    // a cycle (a → b → a): cut it at this folder
    for (let p = f.parent, n = 0; p && n < 100; n++) { const up = folders.find((x) => x.id === p); if (up?.id === f.id) { f.parent = null; break } p = up?.parent ?? null }
  }
  const clips: Record<string, string> = {}
  for (const [k, v] of Object.entries((r.clips && typeof r.clips === 'object' ? r.clips : {}) as Record<string, unknown>).slice(0, 5000)) if (CLIP_NAME.test(k) && typeof v === 'string' && seen.has(v)) clips[k] = v
  return { folders, clips }
}
