'use client'
// Clip library, docked along the bottom of the studio (like Unreal's content browser): folders on the left, a grid of tiles (each an animated
// mannequin) in the middle, the selected clip on the right. Folders are virtual (library.json); double-click any name to rename it.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Switch, type FlagApi } from './Flagging'
import { Grip, useSize } from './useSize'
import { drawMannequin, loadTracks, type Tracks } from './mannequin'
import type { Library } from './library'

export type BClip = { name: string; url: string; stage: string; mtime?: number; secs?: number; frames?: number }
type View = 'all' | 'use' | 'unused' | 'dups' | 'baked' | 'root' | (string & {}) // or a folder id

const CSS = `
.bd{grid-column:1/-1;display:flex;flex-direction:column;min-height:0;border-top:1px solid var(--line);background:var(--panel)}
.bd .bar{flex:none;display:flex;gap:8px;align-items:center;padding:6px 12px;border-bottom:1px solid var(--line)}
.bd .bar input[type=text]{width:200px}
.bd .body{flex:1;min-height:0;display:flex}
.bd .tree{flex:none;position:relative;overflow:auto;padding:6px;border-right:1px solid var(--line);scrollbar-width:thin;scrollbar-color:#3a3055 transparent}
.bd .tr{display:flex;align-items:center;gap:6px;padding:3px 7px;border-radius:6px;cursor:pointer;font-size:12.5px;user-select:none}
.bd .tr:hover{background:var(--panel2)}
.bd .tr.on{background:var(--acc2)}
.bd .tr.over{outline:1px dashed var(--acc);background:var(--panel2)}
.bd .tr .n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bd .tr .c{color:var(--dim);font-size:11px}
.bd .tr .x{opacity:0;cursor:pointer;color:var(--dim);padding:0 2px}
.bd .tr:hover .x{opacity:.8}
.bd .tr svg{flex:none;width:14px;height:14px;color:var(--dim)}
.bd .tr.on svg{color:#fff}
.bd .sep{margin:8px 7px 3px;font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--dim)}
.bd .area{flex:1;min-width:0;overflow:auto;padding:8px 12px 12px;scrollbar-width:thin;scrollbar-color:#3a3055 transparent}
.bd .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:7px}
.bd .tile{display:flex;flex-direction:column;gap:2px;background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:4px 6px 5px;cursor:pointer;min-width:0;outline:none}
.bd .tile:hover,.bd .tile:focus-visible{border-color:#5b4a99}
.bd .tile.on{background:var(--acc2);border-color:#7456c8}
.bd .tile.off{opacity:.45}
.bd canvas{display:block;width:100%}
.bd .tile canvas{height:82px}
.bd .tile .nm{font-weight:600;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bd .tile small{display:flex;gap:6px;align-items:center;font-size:11px;color:var(--dim)}
.bd .tile .dot{width:7px;height:7px;border-radius:50%;background:var(--ok)}
.bd .tile .dup{color:var(--warn);font-weight:700}
.bd .detail{flex:none;position:relative;border-left:1px solid var(--line);padding:10px 12px;display:flex;flex-direction:column;gap:8px;overflow:auto}
.bd .detail canvas{flex:1;min-height:90px;max-height:320px;background:var(--bg);border:1px solid var(--line);border-radius:8px}
.bd .detail .t{display:flex;justify-content:space-between;gap:8px;align-items:baseline}
.bd .detail .t .nm{font-size:14px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bd .chips{display:flex;gap:5px;flex-wrap:wrap}
.bd .acts{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.bd .rn{font:inherit;color:var(--ink);background:var(--bg);border:1px solid var(--acc);border-radius:5px;padding:0 4px;min-width:0;width:100%;outline:none}
.cm{position:fixed;z-index:91;min-width:190px;max-height:60vh;overflow:auto;background:var(--panel);border:1px solid #4d4066;border-radius:8px;padding:4px;box-shadow:0 10px 30px rgba(0,0,0,.5);font-size:12.5px}
.cm div{padding:5px 10px;border-radius:5px;cursor:pointer;white-space:nowrap}
.cm div:hover{background:var(--acc2)}
.cm .danger{color:var(--warn)}
.bd .err{color:var(--warn);font-size:12px}
.bd .grip:hover,.al .grip:hover{background:rgba(155,123,255,.35)}
`

const Folder = () => <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M1.5 3.5A1 1 0 0 1 2.5 2.5h3.2l1.4 1.5h6.4a1 1 0 0 1 1 1v7.5a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1z" /></svg>
const Stack = () => <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><rect x="2" y="3" width="12" height="10" rx="1.5" /></svg>

// One shared loop draws every visible preview (~24 fps), so a full grid of mannequins costs a few ms per frame.
type Inst = { cv: HTMLCanvasElement; tr: Tracks | null; vis: boolean; t0: number }
const insts = new Set<Inst>()
let raf = 0
let last = 0
const tick = (now: number) => {
  raf = insts.size ? requestAnimationFrame(tick) : 0
  if (now - last < 41) return
  last = now
  for (const i of insts) if (i.vis && i.tr) drawMannequin(i.cv, i.tr, (now - i.t0) / 1000)
}

function Preview({ clip }: { clip: BClip }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current!
    const inst: Inst = { cv, tr: null, vis: false, t0: performance.now() }
    const io = new IntersectionObserver(([e]) => {
      inst.vis = e.isIntersecting
      if (inst.vis && !inst.tr) loadTracks(clip.url, clip.mtime).then((t) => { inst.tr = t })
    })
    io.observe(cv)
    insts.add(inst)
    if (!raf) raf = requestAnimationFrame(tick)
    return () => {
      io.disconnect()
      insts.delete(inst)
    }
  }, [clip.url, clip.mtime])
  return <canvas ref={ref} />
}

/** A name you rename by double-clicking it (or F2 on a tile): type, Enter to accept, Esc to cancel. */
function Name({ text, editing, canEdit = true, onStart, onDone, className }: { text: string; editing: boolean; canEdit?: boolean; onStart: () => void; onDone: (v: string | null) => void; className?: string }) {
  if (!editing) return <span className={className} onDoubleClick={canEdit ? (e) => { e.stopPropagation(); onStart() } : undefined} title={canEdit ? 'Doble clic para renombrar' : undefined}>{text}</span>
  return (
    <input
      className="rn"
      autoFocus
      defaultValue={text}
      onFocus={(e) => e.currentTarget.select()}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Enter') onDone(e.currentTarget.value)
        else if (e.key === 'Escape') onDone(null)
      }}
      onBlur={(e) => onDone(e.currentTarget.value)}
    />
  )
}

export default function Browser(p: {
  clips: BClip[]
  pending: number
  usedBy: Record<string, string[]>
  /** slot key -> where it plays, in plain words (catalog.whereIs) */
  where: (key: string) => string[]
  dupsOf: Record<string, string[]>
  disabled: Record<string, true>
  isReady: (name: string) => boolean
  current?: string
  editable: boolean
  lib: Library
  saveLib: (l: Library) => void
  onPick: (c: BClip) => void
  onReady: (name: string, on: boolean) => void
  onRename: (from: string, to: string) => Promise<string | null>
  onDelete: (name: string) => Promise<string | null>
  onEdit: () => void
  onFiles: (f: File[]) => void
  flagApi: FlagApi
}) {
  const [q, setQ] = useState('')
  const [view, setView] = useState<View>('all')
  const [open, setOpen] = useState(true)
  const [ren, setRen] = useState<string | null>(null) // 'f:<folder id>' | 'c:<clip name>'
  const [over, setOver] = useState<string | null>(null)
  const [err, setErr] = useState('')
  const [menu, setMenu] = useState<{ x: number; y: number; items: { label: string; run: () => void; danger?: boolean }[] } | null>(null)
  const [dockH, setDockH, resetDockH] = useSize('dock', 260, 110, 800)
  const [detW, setDetW, resetDetW] = useSize('detail', 300, 200, 600)
  const [treeW, setTreeW, resetTreeW] = useSize('tree', 190, 130, 420)
  const { lib } = p

  const ready = p.clips.filter((c) => c.stage === 'ready')
  const baked = p.clips.filter((c) => c.stage === 'baked')
  const folderOf = (c: BClip) => lib.clips[c.name]
  const sets: Record<string, BClip[]> = {
    all: ready,
    use: ready.filter((c) => p.usedBy[c.name]),
    unused: ready.filter((c) => !p.usedBy[c.name]),
    dups: ready.filter((c) => p.dupsOf[c.name]),
    baked,
    root: ready.filter((c) => !folderOf(c)),
  }
  // folders hold saved clips and also converted-but-unedited ones (a baked clip hides behind the saved clip of the same name)
  const inFolders = [...ready, ...baked.filter((b) => !ready.some((r) => r.name === b.name))]
  const shown = (sets[view] ?? inFolders.filter((c) => folderOf(c) === view)).filter((c) => c.name.toLowerCase().includes(q.trim().toLowerCase()))
  const folderName = (id: string) => lib.folders.find((f) => f.id === id)?.name ?? ''
  const cur = p.clips.find((c) => c.name === p.current && c.stage === 'ready') ?? p.clips.find((c) => c.name === p.current)
  const flash = (m: string) => { setErr(m); if (m) setTimeout(() => setErr(''), 4000) }

  const moveClip = (name: string, folder: string | null) => {
    const clips = { ...lib.clips }
    if (folder) clips[name] = folder
    else delete clips[name]
    p.saveLib({ ...lib, clips })
  }
  const addFolder = (parent: string | null = lib.folders.some((f) => f.id === view) ? view : null) => {
    const id = 'f' + Date.now().toString(36)
    p.saveLib({ ...lib, folders: [...lib.folders, { id, name: 'Nueva carpeta', parent }] })
    setView(id)
    setRen('f:' + id)
  }
  const renameFolder = (id: string, v: string | null) => {
    setRen(null)
    const name = v?.trim()
    if (name) p.saveLib({ ...lib, folders: lib.folders.map((f) => (f.id === id ? { ...f, name: name.slice(0, 40) } : f)) })
  }
  const delFolder = (id: string) => {
    const f = lib.folders.find((x) => x.id === id)
    if (!f) return
    const clips: Record<string, string> = {}
    for (const [k, v] of Object.entries(lib.clips)) if (v !== id) clips[k] = v
    else if (f.parent) clips[k] = f.parent // the clips go up one level; nothing is deleted
    p.saveLib({ folders: lib.folders.filter((x) => x.id !== id).map((x) => (x.parent === id ? { ...x, parent: f.parent } : x)), clips })
    if (view === id) setView('all')
  }
  const pathOf = (id: string): string => {
    const f = lib.folders.find((x) => x.id === id)
    return f ? (f.parent ? pathOf(f.parent) + ' / ' : '') + f.name : ''
  }
  const inside = (id: string, anc: string): boolean => { for (let f = lib.folders.find((x) => x.id === id); f; f = lib.folders.find((x) => x.id === f!.parent)) if (f.id === anc) return true; return false }
  const moveFolder = (id: string, parent: string | null) => {
    if (id === parent || (parent && inside(parent, id))) return // not into itself or one of its own subfolders
    p.saveLib({ ...lib, folders: lib.folders.map((f) => (f.id === id ? { ...f, parent } : f)) })
  }
  const show = (e: React.MouseEvent, items: { label: string; run: () => void; danger?: boolean }[]) => { e.preventDefault(); e.stopPropagation(); setMenu({ x: e.clientX, y: e.clientY, items }) }
  const renameClip = async (name: string, v: string | null) => {
    setRen(null)
    const to = v?.trim()
    if (!to || to === name) return
    flash((await p.onRename(name, to)) ?? '')
  }
  const delClip = async (name: string) => {
    const uses = p.usedBy[name]
    const ok = window.confirm(`¿Borrar «${name}»?` + (uses?.length ? `\n\nSe usa en: ${uses.join(', ')}. Esas poses se quedarán sin animación.` : '') + '\n\nEl archivo se mueve a la carpeta .anim-trash del proyecto (se puede recuperar a mano).')
    if (ok) flash((await p.onDelete(name)) ?? '')
  }
  const drop = (e: React.DragEvent, folder: string | null) => {
    e.preventDefault()
    setOver(null)
    const n = e.dataTransfer.getData('text/plain')
    if (n.startsWith('folder:')) return moveFolder(n.slice(7), folder)
    if (n && p.clips.some((c) => c.name === n)) moveClip(n, folder)
  }
  const dropProps = (key: string, folder: string | null) => ({
    onDragOver: (e: React.DragEvent) => { if (e.dataTransfer.types.includes('text/plain')) { e.preventDefault(); setOver(key) } },
    onDragLeave: () => setOver((o) => (o === key ? null : o)),
    onDrop: (e: React.DragEvent) => drop(e, folder),
  })

  const entry = (key: View, label: string, n: number, icon: ReactNode = <Stack />) => (
    <div key={key} className={`tr ${view === key ? 'on' : ''} ${over === key ? 'over' : ''}`} onClick={() => setView(key)} {...(key === 'root' ? dropProps('root', null) : {})}>
      {icon}<span className="n">{label}</span><span className="c">{n}</span>
    </div>
  )
  const tree = (parent: string | null, depth: number): ReactNode =>
    lib.folders.filter((f) => f.parent === parent).map((f) => (
      <div key={f.id}>
        <div className={`tr ${view === f.id ? 'on' : ''} ${over === f.id ? 'over' : ''}`} style={{ paddingLeft: 7 + depth * 14 }} onClick={() => setView(f.id)} onDoubleClick={() => setRen('f:' + f.id)} draggable onDragStart={(e) => { e.stopPropagation(); e.dataTransfer.setData('text/plain', 'folder:' + f.id) }} onContextMenu={(e) => show(e, [{ label: 'Nueva carpeta dentro', run: () => addFolder(f.id) }, { label: 'Renombrar', run: () => setRen('f:' + f.id) }, { label: 'Borrar carpeta', danger: true, run: () => delFolder(f.id) }])} {...dropProps(f.id, f.id)}>
          <Folder />
          <Name className="n" text={f.name} editing={ren === 'f:' + f.id} onStart={() => setRen('f:' + f.id)} onDone={(v) => renameFolder(f.id, v)} />
          <span className="c">{ready.filter((c) => folderOf(c) === f.id).length}</span>
          <span className="x" title="Borrar la carpeta (las animaciones no se borran)" onClick={(e) => { e.stopPropagation(); delFolder(f.id) }}>✕</span>
        </div>
        {tree(f.id, depth + 1)}
      </div>
    ))

  const tile = (c: BClip) => {
    const uses = p.usedBy[c.name]
    const isReady = c.stage === 'ready'
    return (
      <div
        key={c.url}
        className={`tile ${p.current === c.name ? 'on' : ''} ${p.disabled[c.name] ? 'off' : ''}`}
        tabIndex={0}
        draggable
        onDragStart={(e) => { e.dataTransfer.setData('text/plain', c.name); e.dataTransfer.effectAllowed = 'move' }}
        onClick={() => p.onPick(c)}
        onContextMenu={(e) => show(e, isReady ? [{ label: 'Renombrar', run: () => setRen('c:' + c.name) }, { label: '→ Sin carpeta', run: () => moveClip(c.name, null) }, ...lib.folders.map((f) => ({ label: '→ ' + pathOf(f.id), run: () => moveClip(c.name, f.id) })), { label: 'Borrar animación', danger: true, run: () => delClip(c.name) }] : [{ label: 'Abrir en el visor', run: () => p.onPick(c) }, { label: '→ Sin carpeta', run: () => moveClip(c.name, null) }, ...lib.folders.map((f) => ({ label: '→ ' + pathOf(f.id), run: () => moveClip(c.name, f.id) }))])}
        onKeyDown={(e) => { if (e.key === 'F2' && isReady) setRen('c:' + c.name); else if (e.key === 'Delete' && isReady) delClip(c.name); else if (e.key === 'Enter') p.onPick(c) }}
        title={[c.name, uses?.length ? 'en uso: ' + uses.join(' · ') : '', p.dupsOf[c.name] ? 'copia de: ' + p.dupsOf[c.name].join(', ') : ''].filter(Boolean).join('\n')}
      >
        <Preview clip={c} />
        <Name className="nm" text={c.name} editing={ren === 'c:' + c.name} canEdit={isReady} onStart={() => setRen('c:' + c.name)} onDone={(v) => renameClip(c.name, v)} />
        <small>
          {c.secs !== undefined && <span>{c.secs.toFixed(1)} s</span>}
          {uses && <i className="dot" title={`Se usa en: ${[...new Set(uses.flatMap(p.where))].join(' · ')}`} />}
          {isReady && p.dupsOf[c.name] && <span className="dup" title="Copia exacta de otra toma">=</span>}
          {isReady && !p.isReady(c.name) && <span title="Sin marcar como lista">○</span>}
        </small>
      </div>
    )
  }

  const title = { all: 'Todas', use: 'En uso', unused: 'Sin usar', dups: 'Copias', baked: 'Convertidas', root: 'Sin carpeta' }[view as string] ?? folderName(view)

  return (
    <div className="bd" style={{ height: open ? dockH : 'auto', maxHeight: '75vh', position: 'relative' }}>
 <style>{CSS}</style>
      {menu && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 90 }} onClick={() => setMenu(null)} onContextMenu={(e) => { e.preventDefault(); setMenu(null) }} />
          <div className="cm" style={{ left: Math.min(menu.x, innerWidth - 230), top: Math.min(menu.y, innerHeight - 40 - menu.items.length * 28) }}>
            {menu.items.map((it, i) => <div key={i} className={it.danger ? 'danger' : ''} onClick={() => { setMenu(null); it.run() }}>{it.label}</div>)}
          </div>
        </>
      )}
      {open && <Grip axis="y" size={dockH} set={setDockH} reset={resetDockH} invert style={{ top: -4 }} />}
      <div className="bar">
        <b style={{ whiteSpace: 'nowrap' }}>Biblioteca</b>
        <input type="text" placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="dim" style={{ whiteSpace: 'nowrap' }}>{title} · {shown.length}</span>
        {p.pending > 0 && <span className="hint" style={{ margin: 0 }}>⏳ {p.pending} en cola (Unity abierto)</span>}
        {err && <span className="err">{err}</span>}
        <span style={{ flex: 1 }} />
        <button className="btn sm" onClick={() => addFolder()} title="Crea una carpeta nueva: escribe su nombre y Enter">+ Carpeta</button>
        <label className="btn sm" title="Añadir archivos .json / .glb">
          + Añadir
          <input type="file" accept=".json,.glb" multiple hidden onChange={(e) => p.onFiles(Array.from(e.target.files ?? []))} />
        </label>
        <button className="btn sm" onClick={() => setOpen(!open)} title={open ? 'Plegar' : 'Desplegar'}>{open ? '▾' : '▴'}</button>
      </div>

      {open && (
        <div className="body">
          <div className="tree" style={{ width: treeW }} onContextMenu={(e) => show(e, [{ label: 'Nueva carpeta', run: () => addFolder(null) }])}>
            {entry('all', 'Todas', sets.all.length)}
            {entry('use', 'En uso', sets.use.length)}
            {entry('unused', 'Sin usar', sets.unused.length)}
            {sets.dups.length > 0 && entry('dups', 'Copias', sets.dups.length)}
            {entry('baked', 'Convertidas', sets.baked.length)}
            <div className="sep">Carpetas</div>
            {tree(null, 0)}
            {entry('root', 'Sin carpeta', sets.root.length, <Folder />)}
            {lib.folders.length === 0 && <div className="hint" style={{ margin: '6px 7px' }}>Clic derecho aquí para crear carpetas; arrastra fichas (y carpetas) dentro.</div>}
            <Grip axis="x" size={treeW} set={setTreeW} reset={resetTreeW} style={{ right: 0 }} />
          </div>

          <div className="area" onContextMenu={(e) => show(e, [{ label: lib.folders.some((f) => f.id === view) ? 'Nueva carpeta aquí dentro' : 'Nueva carpeta', run: () => addFolder() }])}>
            {shown.length ? <div className="grid">{shown.map(tile)}</div> : <div className="empty">{p.clips.length ? 'No hay animaciones aquí.' : 'Aún no hay animaciones. Arrastra tus tomas .json o usa «+ Añadir».'}</div>}
          </div>

          <div className="detail" style={{ width: detW }}>
            <Grip axis="x" size={detW} set={setDetW} reset={resetDetW} invert style={{ left: -4 }} />
            {cur ? (
              <>
                <Preview clip={cur} />
                <div className="t">
                  <Name className="nm" text={cur.name} editing={ren === 'd:' + cur.name} canEdit={cur.stage === 'ready'} onStart={() => setRen('d:' + cur.name)} onDone={(v) => renameClip(cur.name, v)} />
                  <span className="dim" style={{ whiteSpace: 'nowrap' }}>{cur.secs !== undefined ? `${cur.secs.toFixed(2)} s` : ''}{cur.frames ? ` · ${cur.frames} f` : ''}</span>
                </div>
                <div className="chips">
                  {(p.usedBy[cur.name] ?? []).flatMap((k) => p.where(k).map((w) => <span key={k + w} className="chip" title={k}>{w}</span>))}
                  {!p.usedBy[cur.name] && cur.stage === 'ready' && <span className="chip">sin usar</span>}
                  {cur.stage === 'ready' && p.dupsOf[cur.name] && <span className="chip warn" title="Contenido idéntico">= {p.dupsOf[cur.name].join(', ')}</span>}
                  {cur.stage === 'baked' && <span className="chip">convertida · sin retocar</span>}
                </div>
                {cur.stage === 'baked' && (
                  <>
                    <select value={lib.clips[cur.name] ?? ''} onChange={(e) => moveClip(cur.name, e.target.value || null)} title="Carpeta de esta animación">
                      <option value="">Sin carpeta</option>
                      {lib.folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                    </select>
                    <div className="acts">
                      <label style={{ whiteSpace: 'nowrap' }} title="Marcarla como lista la guarda tal como está (en ready/) y la ofrece en «Lugares»"><input type="checkbox" checked={p.isReady(cur.name) && p.clips.some((c) => c.stage === 'ready' && c.name === cur.name)} onChange={(e) => p.onReady(cur.name, e.target.checked)} /> lista (la guarda)</label>
                      <span style={{ flex: 1 }} />
                      {p.editable && <button className="btn sm pri" onClick={p.onEdit}>Editar ›</button>}
                    </div>
                  </>
                )}
                {cur.stage === 'ready' && (
                  <>
                    <select value={lib.clips[cur.name] ?? ''} onChange={(e) => moveClip(cur.name, e.target.value || null)} title="Carpeta de esta animación">
                      <option value="">Sin carpeta</option>
                      {lib.folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                    </select>
                    <div className="acts">
                      <Switch on={!p.disabled[cur.name]} onChange={(on) => p.flagApi.clip(cur.name, !on)} title={p.disabled[cur.name] ? 'Desactivada: la web no la usa. Pulsa para activarla.' : 'Activa. Pulsa para que la web deje de usarla.'} />
                      <label style={{ whiteSpace: 'nowrap' }} title="Solo las listas se ofrecen en «Lugares»"><input type="checkbox" checked={p.isReady(cur.name)} onChange={(e) => p.onReady(cur.name, e.target.checked)} /> lista</label>
                      <span style={{ flex: 1 }} />
                      {p.editable && <button className="btn sm pri" onClick={p.onEdit}>Editar ›</button>}
                    </div>
                  </>
                )}
              </>
            ) : (
              <div className="hint" style={{ margin: 0 }}>Elige una ficha: se ve en el visor y aquí salen sus datos. Doble clic en un nombre para cambiarlo.</div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
