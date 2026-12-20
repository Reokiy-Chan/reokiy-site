'use client'
// «Suena ahora»: lo que la web (el iframe de la vista previa) está reproduciendo en este momento, en lenguaje de persona:
// lugar y momento, animación, pose y en qué hueco se dibuja. Lee window.__animLog de la página (mascot/animlog.ts), la misma fuente que el log.
import { useEffect, useState } from 'react'
import { whereIs, secShort } from './catalog'

type Row = { at: string; t: number; src: string; pose: string; clip: string | null; action?: string; slot?: string | null; host: string; slotId?: string; section: string }

export default function NowPlaying() {
  const [rows, setRows] = useState<Row[]>([])
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const id = setInterval(() => {
      try {
        const w = (document.querySelector('iframe') as HTMLIFrameElement | null)?.contentWindow as (Window & { __animLog?: Row[] }) | null | undefined
        const log = w?.__animLog
        if (log) setRows((p) => (p.length === log.length && p[p.length - 1]?.at === log[log.length - 1]?.at ? p : log.slice(-8)))
      } catch {}
    }, 250)
    return () => clearInterval(id)
  }, [])
  const last = rows[rows.length - 1]
  // el hueco de la página donde está dibujada ahora (id del <MascotSlot>) → sección del lab
  const SLOT_SEC: Record<string, string> = { gglass: 'age', lgm: 'loader', hm: 'hero', sm: 'stats', cm: 'commissions', shm: 'commissions', lm: 'links', rm: 'raffles', mm: 'music', mms: 'music', nm: 'general', nfm: '404', kn: 'general', nv: 'general', pfhang: 'profile', rdm: 'redeem' }
  const placeOf = (r: Row) => {
    const id = r.slotId?.startsWith('fam-') ? 'family' : SLOT_SEC[r.slotId ?? '']
    return id ? secShort(id) : ''
  }
  const line = (r: Row) => {
    const all = r.slot ? whereIs(r.slot) : []
    const here = placeOf(r)
    // pose compartida por muchos lugares (p. ej. idle): manda donde está ella ahora; si no, el momento concreto
    const where = all.length > 3 && here ? [`${here} (pose común: ${r.pose})`] : all
    return { where: where.length ? where.slice(0, 2).join(' · ') + (where.length > 2 ? ` +${where.length - 2}` : '') : r.action || r.pose, slot: r.slot }
  }
  return (
    <div style={{ position: 'sticky', top: 0, zIndex: 20, background: 'var(--panel)', borderBottom: '1px solid var(--line)', padding: '6px 14px', fontSize: 12.5 }}>
      {last ? (
        <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
          <b style={{ color: 'var(--ok)' }}>▶ suena ahora</b>
          <span title={last.slot ?? ''}><b>{line(last).where}</b></span>
          <span className="dim">animación <b>{last.clip ?? (last.slot ? '— (solo encuadre)' : '— (pose sin hueco asignado: animación procedural)')}</b> · pose {last.pose}{last.host ? ` · hueco «${last.slotId || last.host}»` : ''}{last.section ? ` · sección ${last.section}` : ''}</span>
          <button className="btn sm" style={{ marginLeft: 'auto' }} onClick={() => setOpen(!open)}>{open ? 'ocultar' : 'últimas'}</button>
        </div>
      ) : (
        <span className="dim">▶ suena ahora: nada todavía (la vista previa aún no ha reproducido ninguna animación)</span>
      )}
      {open && (
        <div style={{ display: 'grid', gap: 2, marginTop: 4 }}>
          {[...rows].reverse().map((r, i) => (
            <div key={r.at + i} className="dim" title={r.slot ?? ''}>{r.at.slice(11, 19)} · {line(r).where} · {r.clip ?? '—'}</div>
          ))}
        </div>
      )}
    </div>
  )
}
