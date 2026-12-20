'use client'
// The order on the wall: the client's idea, what they filled in, their references, and the status rail.
import { useEffect, useState } from 'react'
import FactValue from './FactValue'
import { facts, nextStep, day, tag, typeName, refUrl, type BoardOrder, type ShopConfig, type Status } from './lib'

export default function OrderWall({ o, cfg, onMove, onNote }: {
  o: BoardOrder; cfg: ShopConfig | undefined
  onMove: (o: BoardOrder, to: string) => void; onNote: (o: BoardOrder, text: string) => void
}) {
  const steps: Status[] = (cfg?.statuses ?? []).filter((s) => s.id !== 'cancelled')
  const at = steps.findIndex((s) => s.id === o.status)
  const rows = facts(o, cfg)
  const next = nextStep(cfg, o)
  const [note, setNote] = useState(o.note)
  useEffect(() => setNote(o.note), [o.id, o.note])
  return (
    <div className="order">
      <div className="oh">
        <span className="kick">{typeName(cfg, o.type)} · ordered {day(o.createdAt)} · {o.client.name}</span>
        <b className="g">{tag(o.number)}</b>
        {o.status === 'cancelled'
          ? <div className="steps"><button className="now" disabled>cancelled</button></div>
          : <div className="steps">{steps.map((s, k) => <button key={s.id} className={k < at ? 'done' : k === at ? 'now' : ''} onClick={() => onMove(o, s.id)}>{s.label}</button>)}</div>}
      </div>
      <div className="od">
        {next && <p className="nextstep"><b>next · {next.n} of 6</b>{next.text}</p>}
        <section><span className="kick">their idea</span><p>{o.draft.idea || 'no words, only references'}</p></section>
        <section className="facts">
          {rows.length === 0 && <span><small>nothing else</small><b>·</b></span>}
          {rows.map(([k, v]) => <span key={k}><small>{k}</small><b><FactValue v={v} /></b></span>)}
        </section>
        <section>
          <span className="kick">references · {o.draft.refs.length}</span>
          <div className="refs">{o.draft.refs.map((r, i) => <a key={r + i} href={refUrl(r, i)} target="_blank" rel="noreferrer" style={{ backgroundImage: `url(${refUrl(r, i)})` }} aria-label="open reference" />)}</div>
        </section>
        <label className="noteline">
          <span className="kick">private note</span>
          <input value={note} maxLength={2000} placeholder="only you see this" onChange={(e) => setNote(e.target.value)} onBlur={() => { if (note.trim() !== o.note) onNote(o, note) }} />
        </label>
      </div>
    </div>
  )
}

