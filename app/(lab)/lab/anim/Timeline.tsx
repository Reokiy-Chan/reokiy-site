'use client'

import { useRef } from 'react'
import { keyedBones, type Keys } from './edit'

// Línea de tiempo de claves por hueso (sobre la barra de reproducción del visor). Solo pinta y emite eventos; la lógica de datos vive en edit.ts / AnimLab.

const CSS = `
.al .tl{display:flex;flex-direction:column;gap:5px;padding-bottom:5px;border-bottom:1px solid var(--line);margin-bottom:2px}
.al .tl .tlb{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.al .tl select{max-width:170px}
.al .tl .trk{position:relative;height:30px;margin:0 7px;cursor:pointer;touch-action:none;background:linear-gradient(var(--line),var(--line)) center/100% 1px no-repeat}
.al .tl .trk::before{content:'';position:absolute;inset:3px -7px;background:#ffffff0a;border-radius:6px;pointer-events:none}
.al .tl .ph{position:absolute;top:0;bottom:0;width:2px;margin-left:-1px;background:#fff;opacity:.75;pointer-events:none}
.al .tl .kf{position:absolute;top:50%;width:14px;height:14px;margin:-7px 0 0 -7px;transform:rotate(45deg);background:var(--chg);border:1px solid #14111a;cursor:ew-resize;padding:0;touch-action:none}
.al .tl .kf.zero{background:transparent;border-color:var(--chg)}
.al .tl .kf.sel{background:#fff;outline:2px solid var(--acc)}
.al .tl .band{position:absolute;top:3px;bottom:3px;border-radius:3px;min-width:4px;pointer-events:none;opacity:.6}
.al .tl .band.alta{background:#ff6b6b}.al .tl .band.media{background:#f0a77b}.al .tl .band.baja{background:#e0d27b}
.al .tl .tlo{position:relative}
.al .tl .tlo>summary{list-style:none;cursor:pointer}
.al .tl .tlo>summary::-webkit-details-marker{display:none}
.al .tl .tlo-pop{position:absolute;right:0;bottom:calc(100% + 6px);z-index:40;width:290px;display:flex;flex-direction:column;gap:7px;padding:10px;background:var(--panel);border:1px solid #4d4066;border-radius:8px;box-shadow:0 10px 30px rgba(0,0,0,.5);font-size:12.5px}
.al .tl .tlo-pop label{display:flex;gap:6px;align-items:center}
.al .tl .kfl{display:flex;gap:4px;flex-wrap:wrap;align-items:center;font-size:11px}
.al .tl .kfl .chip{cursor:pointer;padding:0 7px}
.al .tl .kfl .chip.on{border-color:var(--acc);color:var(--ink)}
`

type Props = {
  bones: string[]
  bone: string
  onBone: (b: string) => void
  label: (b: string) => string
  keys?: Keys
  frames: number // total output frames
  frame: number // current frame
  selKey: number | null
  onSelKey: (f: number | null) => void
  onSeek: (f: number) => void
  onAdd: () => void
  onDelete: () => void
  onClear: () => void
  onMove: (from: number, to: number) => void
  gizmo: boolean
  onGizmo: (v: boolean) => void
  follow: boolean
  over: boolean
  onOver: (v: boolean) => void
  fade: number
  perm: boolean
  onPerm: (v: boolean) => void
  onFade: (v: number) => void
  onFollow: (v: boolean) => void
  /** Ranges flagged by the scanner («Revisar»), painted as coloured bands behind the keys. */
  bands?: { f0: number; f1: number; sev: string; title: string }[]
}

export default function Timeline(p: Props) {
  const trk = useRef<HTMLDivElement>(null)
  const dragKey = useRef<number | null>(null) // frame of the key being dragged
  const scrub = useRef(false)
  const last = Math.max(1, p.frames - 1)
  const ks = p.keys?.[p.bone]?.k ?? []
  const keyed = keyedBones(p.keys)
  const frameAt = (clientX: number) => {
    const r = trk.current!.getBoundingClientRect()
    return Math.max(0, Math.min(last, Math.round(((clientX - r.left) / r.width) * last)))
  }
  const pct = (f: number) => `${(Math.min(f, last) / last) * 100}%`
  const hasSel = p.selKey !== null && ks.some((k) => k.f === p.selKey)
  return (
    <div className="tl">
      <style>{CSS}</style>
      <div className="tlb">
        <select value={p.bone} onChange={(e) => p.onBone(e.target.value)} title="Hueso al que se ponen las claves">
          {p.bones.map((b) => <option key={b} value={b}>{p.label(b)}{p.keys?.[b]?.k.length ? ' ●' : ''}</option>)}
        </select>
        <button className="btn sm pri" title="Crea una clave con la pose actual del hueso (tecla K). También: doble clic en la línea" onClick={p.onAdd}>＋ Clave</button>
        {hasSel && <button className="btn sm" title="Borra la clave seleccionada (Supr)" onClick={p.onDelete}>Borrar clave</button>}
        <span className="grow" />
        <details className="tlo">
          <summary className="btn sm" title="Opciones de las claves de este hueso">Opciones</summary>
          <div className="tlo-pop">
            <label><input type="checkbox" checked={p.gizmo} onChange={(e) => p.onGizmo(e.target.checked)} /> Mostrar el gizmo (arrástralo para crear una clave)</label>
            <label title="Las claves sustituyen el movimiento original entre la primera y la última. Sin esto, se suman a él."><input type="checkbox" checked={p.over} disabled={!ks.length} onChange={(e) => p.onOver(e.target.checked)} /> Reemplazar el movimiento original</label>
            {p.over && !p.perm && <label>Fundido al salir ({p.fade} fotogramas)<input type="range" min={1} max={20} value={p.fade} onChange={(e) => p.onFade(+e.target.value)} /></label>}
            <label title="La primera clave vale para toda la animación (p. ej. piernas separadas todo el rato)."><input type="checkbox" checked={p.perm} disabled={!ks.length} onChange={(e) => p.onPerm(e.target.checked)} /> Mantener en toda la animación</label>
            <label title="Los huesos de debajo (p. ej. los dedos de una mano) acompañan el giro."><input type="checkbox" checked={p.follow} disabled={!ks.length} onChange={(e) => p.onFollow(e.target.checked)} /> Mover también los huesos hijos</label>
            <button className="btn sm" disabled={!ks.length} onClick={p.onClear}>Quitar todas las claves de este hueso</button>
          </div>
        </details>
      </div>
      <div
        ref={trk}
        className="trk"
        title="Clic: ir a ese fotograma · doble clic: nueva clave · arrastra un rombo para moverlo"
        onDoubleClick={(e) => { p.onSeek(frameAt(e.clientX)); setTimeout(p.onAdd, 40) }}
        onPointerDown={(e) => {
          if (e.button !== 0) return
          scrub.current = true
          e.currentTarget.setPointerCapture(e.pointerId)
          p.onSelKey(null)
          p.onSeek(frameAt(e.clientX))
        }}
        onPointerMove={(e) => {
          if (dragKey.current !== null) {
            const nf = frameAt(e.clientX)
            if (nf !== dragKey.current && !ks.some((k) => k.f === nf)) {
              p.onMove(dragKey.current, nf)
              dragKey.current = nf
              p.onSelKey(nf)
              p.onSeek(nf)
            }
          } else if (scrub.current) p.onSeek(frameAt(e.clientX))
        }}
        onPointerUp={() => {
          scrub.current = false
          dragKey.current = null
        }}
        onPointerCancel={() => {
          scrub.current = false
          dragKey.current = null
        }}
      >
        {(p.bands ?? []).map((b, i) => (
          <div key={i} className={`band ${b.sev}`} title={b.title} style={{ left: pct(b.f0), width: `${(Math.max(0, Math.min(b.f1, last) - Math.min(b.f0, last)) / last) * 100}%` }} />
        ))}
        {ks.map((k) => (
          <button
            key={k.f}
            className={`kf ${p.selKey === k.f ? 'sel' : ''} ${Math.abs(k.x) + Math.abs(k.y) + Math.abs(k.z) < 0.01 ? 'zero' : ''}`}
            style={{ left: pct(k.f) }}
            title={`${Math.abs(k.x) + Math.abs(k.y) + Math.abs(k.z) < 0.01 ? 'Anclaje (sin giro) en' : 'Clave en'} el fotograma ${k.f}: ${k.x.toFixed(0)}° / ${k.y.toFixed(0)}° / ${k.z.toFixed(0)}°`}
            aria-label={`Clave en el fotograma ${k.f}`}
            onPointerDown={(e) => {
              if (e.button !== 0) return
              e.stopPropagation()
              dragKey.current = k.f
              trk.current!.setPointerCapture(e.pointerId)
              p.onSelKey(k.f)
              p.onSeek(k.f)
            }}
          />
        ))}
        <div className="ph" style={{ left: pct(p.frame) }} />
      </div>
      {keyed.length > 0 && (
        <div className="kfl">
          <span className="dim">Con claves:</span>
          {keyed.map((b) => (
            <button key={b} className={`chip ${b === p.bone ? 'on' : ''}`} title="Elegir este hueso" onClick={() => p.onBone(b)}>{p.label(b)} · {p.keys![b].k.length}</button>
          ))}
        </div>
      )}
    </div>
  )
}
