'use client'

// Pestaña «Lugares»: dónde se usa cada animación en la web, sin jerga. Todo son «momentos» (algo que pasa en una sección: un gag, una acción
// o una pose suelta): eliges una animación para el momento, ajustas el encuadre y lo pruebas. Por debajo siguen siendo los slots de
// slots.json (`pose@acción` propio del momento, o la `pose` general cuando está compartida).
import { useMemo, useRef, useState } from 'react'
import type { Framing } from '../../../(site)/mascot/director'
import { SECTIONS, ITEMS, POSE_ES, secPoses, isFg, whereIs, whereShort, type Sec, type Item, type Fire } from './catalog'
import type { Slot, Variant } from './AnimLab'
import { type FlagApi } from './Flagging'
import type { Library } from './library'

export type LugaresProps = {
  slots: Record<string, Slot>
  readyClips: { name: string }[]
  editSlot: (pose: string, fn: (s: Slot) => Slot, liveIdx?: number) => void
  patchVar: (pose: string, i: number, patch: Partial<Variant>) => void
  openFr: string
  setOpenFr: (k: string) => void
  tryPose: (sec: Sec, pose: string, variant?: number) => void
  fire: (f: Fire) => void
  flagApi: FlagApi
  /** the library folders (virtual): the clip picker browses them */
  lib: Library
}

const CSS = `
.al .lg2-top{display:flex;flex-direction:column;gap:8px;padding:12px 14px 6px}
.al .lg2-top .row{gap:8px}
.al .lg2-top input[type=search]{flex:1;min-width:120px}
.al .lg2-sec{border-top:1px solid var(--line)}
.al .lg2-sec>summary{display:flex;align-items:center;gap:8px;cursor:pointer;padding:9px 14px;list-style:none}
.al .lg2-sec>summary::-webkit-details-marker{display:none}
.al .lg2-sec>summary::before{content:'▸';color:var(--dim);width:10px}
.al .lg2-sec[open]>summary::before{content:'▾'}
.al .lg2-sec[open]>summary b{color:#fff}
.al .lg2-m{border-top:1px solid var(--line)}
.al .lg2-mh{display:flex;align-items:center;gap:8px;padding:6px 14px 6px 22px;cursor:pointer}
.al .lg2-mh:hover{background:var(--panel2)}
.al .lg2-mh.on{background:var(--acc2)}
.al .lg2-mh .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.al .lg2-mh .cl{color:var(--dim);font-size:12px;max-width:42%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.al .lg2-st{width:14px;text-align:center;font-weight:700;flex:none}
.al .lg2-st.ok{color:var(--ok)}.al .lg2-st.no{color:#e0707a}
.al .lg2-ed{display:flex;flex-direction:column;gap:10px;padding:10px 14px 14px 22px;background:var(--panel);border-left:2px solid #7456c8;margin-left:14px}
.al .lg2-var{display:flex;flex-direction:column;gap:6px;padding:8px;border:1px solid var(--line);border-radius:8px;background:var(--bg)}
.al .lg2-ed .row{gap:8px}
.al .cp{position:relative;min-width:0}
.al .cp>.btn{width:100%;display:flex;justify-content:space-between;gap:8px;text-align:left}
.al .cp>.btn span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.al .cp-pop{position:absolute;left:0;right:0;top:calc(100% + 4px);z-index:60;min-width:240px;max-height:300px;display:flex;flex-direction:column;background:var(--panel);border:1px solid #4d4066;border-radius:8px;box-shadow:0 10px 30px rgba(0,0,0,.5)}
.al .cp-path{display:flex;gap:4px;flex-wrap:wrap;align-items:center;padding:6px 8px;border-bottom:1px solid var(--line);font-size:12px}
.al .cp-path button{background:none;border:0;color:var(--acc);cursor:pointer;padding:0}
.al .cp-list{overflow:auto;padding:4px}
.al .cp-it{display:flex;gap:8px;align-items:center;padding:5px 8px;border-radius:6px;cursor:pointer;font-size:12.5px}
.al .cp-it:hover{background:var(--acc2)}
.al .cp-it.on{background:#3a2d63}
.al .cp-it .c{margin-left:auto;color:var(--dim);font-size:11px;max-width:55%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.al .cp-it .c.free{color:var(--ok)}
.al .cp-it.dim{color:var(--dim)}
`

export default function Lugares(P: LugaresProps) {
  const { slots, readyClips, editSlot, patchVar, openFr, setOpenFr, tryPose, fire, flagApi, lib } = P
  const fl = flagApi.flags
  const [q, setQ] = useState('')
  const [onlyMissing, setOnlyMissing] = useState(false)
  const [sel, setSel] = useState('') // open pose: `${section id}|${pose}`
  const [opened, setOpened] = useState<Record<string, boolean>>({})

  // Section -> its poses (what the mascot does there). A pose's gags / actions are the things that trigger it.
  const secs = useMemo(() => {
    const ids = new Set(SECTIONS.map((s) => s.id))
    return SECTIONS.map((s) => {
      const items = ITEMS.filter((i) => i.sec === s.id || (s.id === 'general' && !ids.has(i.sec)))
      return { s, items, ps: secPoses(s) as string[] }
    }).filter((x) => x.ps.length)
  }, [])

  const clipOf = (p: string) => slots[p]?.variants.find((v) => v.clip && !v.off)?.clip
  const nq = q.trim().toLowerCase()
  const nameOf = (p: string) => POSE_ES[p as keyof typeof POSE_ES] ?? p
  const hit = (s: Sec, p: string) => (!nq || `${nameOf(p)} ${p} ${s.label}`.toLowerCase().includes(nq)) && (!onlyMissing || !clipOf(p))
  const all = [...new Set(secs.flatMap((x) => x.ps))]
  const done = all.filter((p) => clipOf(p)).length

  const names = readyClips.map((c) => c.name)
  // clip -> the slots that already play it (so the picker can say where each animation is used)
  const usedBy = useMemo(() => {
    const m: Record<string, string[]> = {}
    for (const [k, sl] of Object.entries(slots)) for (const v of sl.variants) if (v.clip && !(m[v.clip] ??= []).includes(k)) m[v.clip].push(k)
    return m
  }, [slots])

  const Frame = ({ k, v, i, pose }: { k: string; v: Variant; i: number; pose: string }) => (
    <div className="card" style={{ gap: 8 }}>
      <Fld label="Plano">
        <select value={v.shot ?? ''} onChange={(e) => patchVar(k, i, { shot: (e.target.value || undefined) as Framing['shot'] })}>
          <option value="">según la web</option>
          <option value="full">cuerpo entero</option>
          <option value="bust">busto</option>
          <option value="face">cara (primer plano)</option>
          <option value="glass">cara tras el cristal</option>
          <option value="legs">piernas</option>
        </select>
      </Fld>
      <Fld label="Tamaño" value={`${(v.zoom ?? 1).toFixed(2)}×`}>
        <input type="range" min={0.5} max={3} step={0.05} value={v.zoom ?? 1} onChange={(e) => patchVar(k, i, { zoom: +e.target.value === 1 ? undefined : +e.target.value })} />
      </Fld>
      <Fld label="Izquierda ↔ derecha" value={(v.dx ?? 0).toFixed(2)}>
        <input type="range" min={-1.5} max={1.5} step={0.01} value={v.dx ?? 0} onChange={(e) => patchVar(k, i, { dx: +e.target.value || undefined })} />
      </Fld>
      <Fld label="Abajo ↔ arriba" value={(v.dy ?? 0).toFixed(2)}>
        <input type="range" min={-1.5} max={1.5} step={0.01} value={v.dy ?? 0} onChange={(e) => patchVar(k, i, { dy: +e.target.value || undefined })} />
      </Fld>
      <Fld label="Girar la cámara" value={`${Math.round(v.yaw ?? 0)}°`}>
        <input type="range" min={-90} max={90} step={1} value={v.yaw ?? 0} onChange={(e) => patchVar(k, i, { yaw: +e.target.value || undefined })} />
      </Fld>
      <Fld label="Capa">
        <select value={v.layer ?? (isFg(pose) ? 'over' : '')} onChange={(e) => patchVar(k, i, { layer: (e.target.value || undefined) as Framing['layer'] })}>
          <option value="">como en la web</option>
          <option value="over">encima de la interfaz</option>
          <option value="under">debajo de la interfaz</option>
        </select>
      </Fld>
      <button className="btn sm" onClick={() => patchVar(k, i, { shot: undefined, zoom: undefined, dx: undefined, dy: undefined, yaw: undefined, layer: undefined })}>Restablecer encuadre</button>
    </div>
  )

  /** The animations of one slot (`pose` or `pose@action`): pick the clip, loop, framing, try. */
  const Slots = ({ s, k, pose }: { s: Sec; k: string; pose: string }) => {
    const sl = slots[k]
    const vs = sl?.variants ?? []
    if (!vs.length)
      return (
        <ClipPicker clips={names} lib={lib} off={fl.disabledClips} usedBy={usedBy} onPick={(c) => { if (c) editSlot(k, () => ({ mode: 'random', variants: [{ clip: c, loop: true }], ...(k === pose ? { shared: true } : {}) })) }} />
      )
    return (
      <>
        {vs.map((v, i) => {
          const fk = `${k}#${i}`
          const hasFr = !!(v.shot || v.zoom || v.dx || v.dy || v.yaw || v.layer)
          return (
            <div key={i} className="lg2-var">
              <div className="row">
                <div className="grow" style={{ minWidth: 0 }}><ClipPicker value={v.clip} clips={names} lib={lib} off={fl.disabledClips} usedBy={usedBy} none="— ninguna (solo encuadre) —" onPick={(c) => patchVar(k, i, { clip: c, loop: c ? v.loop : undefined })} /></div>
                <label title="Repetir en bucle"><input type="checkbox" disabled={!v.clip} checked={!!v.loop} onChange={(e) => patchVar(k, i, { loop: e.target.checked })} /> bucle</label>
              </div>
              <div className="row">
                <button className={`btn sm ${hasFr ? 'on' : ''}`} onClick={() => setOpenFr(openFr === fk ? '' : fk)}>Encuadre</button>
                <button className="btn sm" title="Probar solo esta animación en la web" onClick={() => tryPose(s, k, i)}>▶ Probar</button>
                {vs.length > 1 && <label title="Si la desmarcas, la web no la elige (aquí la puedes probar igual)"><input type="checkbox" checked={!v.off} onChange={(e) => patchVar(k, i, { off: e.target.checked ? undefined : true })} /> activa</label>}
                <span className="grow" />
                <button className="btn sm" title="Quitar" onClick={() => { flagApi.shiftVar(k, i); editSlot(k, (x) => ({ ...x, variants: x.variants.filter((_, j) => j !== i) })) }}>✕</button>
              </div>
              {openFr === fk && Frame({ k, v, i, pose })}
            </div>
          )
        })}
        <div className="row">
          <button className="btn sm" title="Con varias, la web elige una cada vez" onClick={() => editSlot(k, (x) => ({ ...x, variants: [...x.variants, {}] }))}>+ otra animación</button>
          {vs.length > 1 && (
            <select value={sl?.mode} onChange={(e) => editSlot(k, (x) => ({ ...x, mode: e.target.value as Slot['mode'] }))}>
              <option value="random">al azar</option>
              <option value="cycle">en orden</option>
            </select>
          )}
        </div>
      </>
    )
  }

  const Editor = ({ s, p, items }: { s: Sec; p: string; items: Item[] }) => {
    const users = items.filter((i) => i.poses.includes(p as never))
    return (
      <div className="lg2-ed">
        {Slots({ s, k: p, pose: p })}
        {slots[p] && <button className="btn pri sm" style={{ alignSelf: 'flex-start' }} title="Fuerza esta pose en la web de la vista previa" onClick={() => tryPose(s, p)}>▶ Probar en la web</button>}
        {users.length > 0 && (
          <details>
            <summary className="dim" style={{ cursor: 'pointer' }}>Se usa en {users.length} {users.length === 1 ? 'momento' : 'momentos'}</summary>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 }}>
              {users.map((it) => {
                const ok = `${p}@${it.id}`
                const own = !!slots[ok]?.variants.length
                return (
                  <div key={it.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div className="row">
                      <span className="grow" title={`${it.when}\n${it.script}`} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.name}</span>
                      {it.fire && <button className="btn sm" title="Lanza este momento de verdad en la web" onClick={() => fire(it.fire!)}>▶</button>}
                      <button className={`btn sm ${own ? 'on' : ''}`} title={own ? 'Tiene su propia animación: pulsa para quitarla y volver a la general' : 'Usa la animación general de la pose. Pulsa para darle una propia solo a este momento'} onClick={() => editSlot(ok, () => (own ? { mode: 'random', variants: [] } : { mode: 'random', variants: (slots[p]?.variants ?? [{}]).map((v) => ({ ...v })) }))}>{own ? 'propia ✓' : 'general'}</button>
                    </div>
                    {own && <div style={{ paddingLeft: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>{Slots({ s, k: ok, pose: p })}</div>}
                  </div>
                )
              })}
            </div>
          </details>
        )}
      </div>
    )
  }

  const shown = secs.map(({ s, items, ps }) => ({ s, items, ps, list: ps.filter((p) => hit(s, p)) })).filter((x) => x.list.length)
  const filtering = !!nq || onlyMissing

  return (
    <div>
      <style>{CSS}</style>
      <div className="lg2-top">
        <div className="sech"><span>¿Dónde se usa cada animación?</span><span className="dim">{done}/{all.length} con animación</span></div>
        <div className="row">
          <input type="search" placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} />
          <label style={{ whiteSpace: 'nowrap' }}><input type="checkbox" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} /> solo sin animación</label>
        </div>
      </div>
      {shown.length === 0 && <div className="hint" style={{ padding: '8px 14px' }}>Nada coincide.</div>}
      {shown.map(({ s, items, ps, list }) => {
        const ok = ps.filter((p) => clipOf(p)).length
        return (
          <details key={s.id} className="lg2-sec" open={filtering || !!opened[s.id]} onToggle={(e) => { const o = (e.currentTarget as HTMLDetailsElement).open; if (!filtering && o !== !!opened[s.id]) setOpened((c) => ({ ...c, [s.id]: o })) }}>
            <summary>
              <b className="grow" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.label}</b>
              <span className={`chip ${ok === ps.length ? 'ok' : ''}`}>{ok}/{ps.length}</span>
            </summary>
            {list.map((p) => {
              const id = `${s.id}|${p}`
              const clip = clipOf(p)
              return (
                <div key={id} className="lg2-m">
                  <div className={`lg2-mh ${sel === id ? 'on' : ''}`} onClick={() => setSel(sel === id ? '' : id)}>
                    <span className={`lg2-st ${clip ? 'ok' : 'no'}`} title={clip ? 'Tiene animación' : 'Sin animación'}>{clip ? '✓' : '○'}</span>
                    <span className="nm" title={p}>{nameOf(p)}</span>
                    <span className="cl">{clip ?? ''}</span>
                  </div>
                  {sel === id && Editor({ s, p, items })}
                </div>
              )
            })}
          </details>
        )
      })}
    </div>
  )
}

/** Clip picker that browses the library folders (like the file picker of any app) instead of one long list. */
function ClipPicker({ value, clips, lib, off, none, usedBy, onPick }: { value?: string; clips: string[]; lib: Library; off: Record<string, true>; none?: string; usedBy: Record<string, string[]>; onPick: (c: string | undefined) => void }) {
  const [open, setOpen] = useState(false)
  const [at, setAt] = useState<string | null>(null) // folder id; null = root
  const [q, setQ] = useState('')
  const [free, setFree] = useState(false) // only the clips nobody plays yet
  const box = useRef<HTMLDivElement>(null)
  const folderOf = (c: string) => lib.clips[c] ?? null
  const subs = lib.folders.filter((f) => f.parent === at)
  const ok = (c: string) => !free || !usedBy[c]
  const here = clips.filter((c) => folderOf(c) === at && ok(c))
  const count = (id: string): number => clips.filter((c) => folderOf(c) === id).length + lib.folders.filter((f) => f.parent === id).reduce((n, f) => n + count(f.id), 0)
  const trail: { id: string | null; name: string }[] = [{ id: null, name: 'Todas' }]
  for (let f = lib.folders.find((x) => x.id === at); f; f = lib.folders.find((x) => x.id === f!.parent)) trail.splice(1, 0, { id: f.id, name: f.name })
  const nq = q.trim().toLowerCase()
  const found = nq ? clips.filter((c) => ok(c) && (c.toLowerCase().includes(nq) || (usedBy[c] ?? []).flatMap(whereIs).join(' ').toLowerCase().includes(nq))) : [] // also searchable by where it plays
  const item = (c: string) => (
    <div key={c} className={`cp-it ${c === value ? 'on' : ''}`} onClick={() => { onPick(c); setOpen(false) }}>
      <span>{c}{off[c] ? ' (desactivada)' : ''}</span>
      <span className={`c ${usedBy[c] ? '' : 'free'}`} title={usedBy[c] ? `Ya suena en: ${[...new Set(usedBy[c].flatMap(whereIs))].join(' · ')}` : 'Ninguna pose la usa todavía'}>{usedBy[c] ? whereShort(usedBy[c]) : 'libre'}</span>
    </div>
  )
  return (
    <div className="cp" ref={box}>
      <button className="btn sm" onClick={() => { setOpen(!open); if (!open) { setAt(value ? folderOf(value) : null); setQ('') } }} title="Elegir animación">
        <span>{value ?? none ?? '— elegir animación —'}</span><span className="dim">▾</span>
      </button>
      {open && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 59 }} onClick={() => setOpen(false)} />
          <div className="cp-pop">
            <div className="cp-path">
              <input type="search" placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 90 }} />
              <label className="dim" style={{ display: 'flex', gap: 3, alignItems: 'center' }} title="Oculta las que ya suenan en algún sitio"><input type="checkbox" checked={free} onChange={(e) => setFree(e.target.checked)} />libres</label>
              {!nq && trail.map((t, i) => <span key={String(t.id)}>{i > 0 && ' / '}<button onClick={() => setAt(t.id)}>{t.name}</button></span>)}
            </div>
            <div className="cp-list">
              {nq ? (
                found.length ? found.map(item) : <div className="cp-it dim">Nada coincide</div>
              ) : (
                <>
                  {none !== undefined && at === null && <div className={`cp-it dim ${!value ? 'on' : ''}`} onClick={() => { onPick(undefined); setOpen(false) }}>{none}</div>}
                  {subs.map((f) => <div key={f.id} className="cp-it" onClick={() => setAt(f.id)}>📁 {f.name}<span className="c">{count(f.id)}</span></div>)}
                  {here.map(item)}
                  {!subs.length && !here.length && <div className="cp-it dim">Carpeta vacía</div>}
                </>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

function Fld({ label, value, hint, children }: { label: string; value?: string; hint?: string; children: React.ReactNode }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <span className="row" style={{ justifyContent: 'space-between' }}><span>{label}</span>{value && <span className="dim">{value}</span>}</span>
      {children}
      {hint && <span className="hint">{hint}</span>}
    </label>
  )
}
