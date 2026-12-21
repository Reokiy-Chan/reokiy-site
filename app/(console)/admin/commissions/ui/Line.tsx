'use client'
// The belt with its five machines. Paper tickets are hers to do (they pile up, the number opens the pile); the small chips under the belt wait for the client.
import { useEffect, useRef, useState } from 'react'
import { useShell } from '../../ui/Shell'
import { MACHINES } from './machines'
import { stage, tag, typeName, unanswered, type BoardOrder, type ShopConfig } from './lib'

export const tint = (cfg: ShopConfig | undefined, type: string) => ['#7a6bd1', '#c0688f', '#e0a63a', '#4f9d92', '#c9594b'][Math.max(0, cfg?.types.findIndex((t) => t.key === type) ?? 0) % 5]

export function Ticket({ o, cfg, on, i = 0, pick }: { o: BoardOrder; cfg: ShopConfig | undefined; on?: boolean; i?: number; pick?: (id: string) => void }) {
  const msgs = unanswered(o)
  return (
    <button className={`tk ${on ? 'on' : ''}`} onClick={() => pick?.(o.id)} title={`${tag(o.number)} ${o.client.name}`} style={{ ['--ty' as string]: tint(cfg, o.type), translate: `${i * 4}px ${-i * 6}px`, zIndex: 5 - i }}>
      <span className="av">{o.client.name[0]}</span>
      <span className="who"><b>{o.client.name}</b><small>{typeName(cfg, o.type)}</small></span>
      {msgs > 0 && <em title={`${msgs} unanswered`}>{msgs}</em>}
    </button>
  )
}

export default function Line({ orders, cfg, sel, hit, run, pick }: { orders: BoardOrder[]; cfg: ShopConfig | undefined; sel: BoardOrder | null; hit: number; run: boolean; pick: (id: string) => void }) {
  const { stand } = useShell()
  const her = useRef<HTMLDivElement>(null)
  const [fan, setFan] = useState(-1)
  useEffect(() => { stand(her.current); return () => stand(null) }, [stand])
  useEffect(() => setFan(-1), [sel?.id])
  useEffect(() => {
    if (fan < 0) return
    const off = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !(e.target as Element).closest('.fan,.more')) setFan(-1) }
    addEventListener('keydown', off); addEventListener('pointerdown', off)
    return () => { removeEventListener('keydown', off); removeEventListener('pointerdown', off) }
  }, [fan])

  const now = sel ? stage(cfg, sel).step : 4
  const at = Math.min(now, 4)
  const first = cfg?.statuses[0]?.id
  return (
    <div className={`line ${run ? 'run' : ''}`}>
      <div className="belt" />
      {MACHINES.map((m, i) => {
        const here = orders.filter((o) => stage(cfg, o).step === i)
        const mine = here.filter((o) => stage(cfg, o).turn === 'you').sort((a, b) => Number(b.id === sel?.id) - Number(a.id === sel?.id) || a.number - b.number)
        const theirs = here.filter((o) => stage(cfg, o).turn === 'them').sort((a, b) => unanswered(b) - unanswered(a) || b.number - a.number)
        return (
          <div key={m.name} data-step={i} className={`st ${mine.length ? 'busy' : ''} ${sel && now === i ? 'act' : ''} ${hit === i ? 'hit' : ''}`}>
            <span className="nm">{m.name}</span>
            <svg className="mach" viewBox="0 0 150 146" aria-hidden="true" dangerouslySetInnerHTML={{ __html: m.svg }} />
            <div className="pile">
              {mine.slice(0, 3).map((o, k) => <Ticket key={o.id} o={o} cfg={cfg} on={o.id === sel?.id} i={k} pick={pick} />)}
              {mine.length > 1 && <button className="more" onClick={() => setFan(fan === i ? -1 : i)} aria-expanded={fan === i} aria-label={`show the ${mine.length} orders here`}>{mine.length}</button>}
            </div>
            {fan === i && <div className="fan">{mine.map((o) => <Ticket key={o.id} o={o} cfg={cfg} on={o.id === sel?.id} pick={pick} />)}</div>}
            <div className="wait">
              {theirs.slice(0, 3).map((o) => {
                const n = unanswered(o)
                return <button key={o.id} className={`${o.id === sel?.id ? 'on' : ''} ${n ? 'msg' : ''}`} onClick={() => pick(o.id)}>{n ? `${o.client.name} wrote` : o.status === first ? `new · ${o.client.name}` : `${o.client.name}'s turn`}</button>
              })}
              {theirs.length > 3 && <select value="" onChange={(e) => pick(e.target.value)} aria-label="more orders waiting for the client"><option value="">+{theirs.length - 3}</option>{theirs.slice(3).map((o) => <option key={o.id} value={o.id}>{tag(o.number)} {o.client.name}</option>)}</select>}
            </div>
          </div>
        )
      })}
      <div className="her" ref={her} style={{ ['--at' as string]: at, ['--side' as string]: at > 3 ? 0 : 1 }} />
    </div>
  )
}
