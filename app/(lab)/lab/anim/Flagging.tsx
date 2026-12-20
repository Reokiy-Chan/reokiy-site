'use client'

// Controles compartidos de «desactivar» y «⚑ revisar» (Lugares y lista de animaciones). Los datos viven en public/anim/flags.json
// (mascot/flags.ts); desactivar afecta a la web real, revisar solo al estudio.
import { useState } from 'react'
import type { Flags } from '../../../(site)/mascot/flags'

export type FlagApi = {
  flags: Flags
  /** note = null quita la marca; string (también vacío) la pone o actualiza la nota */
  review: (id: string, note: string | null) => void
  gag: (id: string, off: boolean) => void
  clip: (name: string, off: boolean) => void
  /** se quita la variación i de una pose: las marcas de revisión de las siguientes bajan un puesto */
  shiftVar: (pose: string, i: number) => void
}

export const CSS = `
.al .sw{display:inline-flex;align-items:center;gap:5px;cursor:pointer;font-size:12px;white-space:nowrap;border:1px solid var(--line);border-radius:99px;padding:1px 9px 1px 4px;background:var(--panel2);color:var(--ink)}
.al .sw i{display:inline-block;width:22px;height:12px;border-radius:99px;background:var(--line);position:relative;flex:none}
.al .sw i::after{content:'';position:absolute;left:1px;top:1px;width:10px;height:10px;border-radius:50%;background:var(--dim);transition:left .12s}
.al .sw.on i{background:var(--ok)}.al .sw.on i::after{left:11px;background:#fff}
.al .sw.dis{color:var(--warn);border-color:var(--warn)}
.al .sw input{position:absolute;opacity:0;pointer-events:none}
.al .off-row{opacity:.5}
.al .off-row:hover{opacity:.85}
.al .rv{position:relative;display:inline-block}
.al .rv .btn.flag{color:#ffb347}
.al .rv-pop{position:absolute;right:0;top:100%;margin-top:4px;z-index:30;background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:8px;display:flex;flex-direction:column;gap:6px;width:230px;box-shadow:0 6px 20px #0008}
.al .rv-pop input{width:100%}
`

/** interruptor «activa / desactivada» */
export function Switch({ on, onChange, title }: { on: boolean; onChange: (on: boolean) => void; title?: string }) {
  return (
    <label className={`sw ${on ? 'on' : 'dis'}`} title={title ?? (on ? 'Activa: la web la usa. Pulsa para desactivarla.' : 'Desactivada: la web no la usa. Pulsa para activarla.')}>
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} />
      <i />{on ? 'activa' : 'desactivada'}
    </label>
  )
}

const when = (t: number) => (t ? new Date(t).toLocaleString('es', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '')

/** botón ⚑ con un popover pequeño para la nota */
export function ReviewBtn({ id, api }: { id: string; api: FlagApi }) {
  const cur = api.flags.review[id]
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const toggle = () => {
    if (!open) setNote(cur?.note ?? '')
    setOpen(!open)
  }
  return (
    <span className="rv">
      <button className={`btn sm ${cur ? 'flag on' : ''}`} onClick={toggle} title={cur ? `Para revisar${cur.note ? ': ' + cur.note : ''} (${when(cur.at)})` : 'Marcar para revisión'}>⚑{cur ? ' revisar' : ''}</button>
      {open && (
        <div className="rv-pop" onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false) }}>
          <input autoFocus type="text" maxLength={200} placeholder="Nota corta (opcional)" value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { api.review(id, note.trim()); setOpen(false) } }} />
          <div className="row">
            <button className="btn sm pri grow" onClick={() => { api.review(id, note.trim()); setOpen(false) }}>{cur ? 'Guardar nota' : '⚑ Marcar'}</button>
            {cur && <button className="btn sm" onClick={() => { api.review(id, null); setOpen(false) }}>Quitar marca</button>}
            <button className="btn sm" onClick={() => setOpen(false)}>✕</button>
          </div>
          {cur && <span className="hint">Marcada el {when(cur.at)}</span>}
        </div>
      )}
    </span>
  )
}
