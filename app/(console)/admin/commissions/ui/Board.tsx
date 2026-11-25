'use client'
// The board: one column per status, cards drag between them, the arrow moves a card to the next step.
// "cancelled" is the last column: dropping a card there cancels the order.
import { useState, type DragEvent } from 'react'
import { eur, tag, paidCount, unanswered, waitingQuote, typeName, type Board as BoardData, type BoardOrder, type ShopConfig } from './lib'

export default function Board({ board, cfg, sel, onOpen, onMove }: {
  board: BoardData; cfg: ShopConfig | undefined; sel: string | null
  onOpen: (o: BoardOrder) => void; onMove: (o: BoardOrder, to: string) => void
}) {
  const [drag, setDrag] = useState<BoardOrder | null>(null)
  const drop = (id: string) => (e: DragEvent) => { e.preventDefault(); if (drag && drag.status !== id) onMove(drag, id); setDrag(null) }
  const cols = board.columns
  const lastReal = cols.filter((c) => c.status.id !== 'cancelled').length - 1
  return (
    <div className="board">
      {cols.map(({ status: s, orders }, k) => (
        <section key={s.id} className={`col ${drag ? 'drop' : ''} ${s.id === 'cancelled' ? 'gone' : ''}`} onDragOver={(e) => e.preventDefault()} onDrop={drop(s.id)}>
          <header><span className="kick">{s.label}</span><b>{orders.length}</b>{s.active && <i className="act" title="counts as active" />}</header>
          {orders.map((o) => {
            const quote = waitingQuote(cfg, o) ? (o.quote ? o.quote.state : 'waiting') : null
            const un = unanswered(o)
            return (
              <article key={o.id} className={`card ${o.id === sel ? 'sel' : ''}`} draggable onDragStart={() => setDrag(o)} onDragEnd={() => setDrag(null)} onClick={() => onOpen(o)}>
                <div className="h">
                  {o.client.avatar ? <img className="pfp" src={o.client.avatar} alt="" /> : <span className="pfp ph">{o.client.name.slice(0, 1)}</span>}
                  <b>{tag(o.number)}</b><span className="dim">{o.client.name}</span>{un ? <em className="un" title="waiting for your answer">{un}</em> : null}
                </div>
                <div className="m">
                  <span className={`ty ${o.type}`}>{typeName(cfg, o.type)}</span>
                  {quote ? <span className="q">quote · {quote}</span> : <span>{eur(o.totalCents)} <i className={`pb p${paidCount(o)}`} /></span>}
                </div>
                {(o.skipLine || o.draft.date || o.banned || o.note) && (
                  <div className="t">
                    {o.skipLine && <span className="skip">skip the line</span>}
                    {o.draft.date && <span>by {o.draft.date}</span>}
                    {o.banned && <span className="bad">banned</span>}
                    {o.note && <span className="booth" title={o.note}>note</span>}
                  </div>
                )}
                {k < lastReal && <button className="next" onClick={(e) => { e.stopPropagation(); onMove(o, cols[k + 1].status.id) }} title={`move to ${cols[k + 1].status.label}`} aria-label={`move to ${cols[k + 1].status.label}`}>→</button>}
              </article>
            )
          })}
          {orders.length === 0 && <p className="none">nothing here</p>}
        </section>
      ))}
    </div>
  )
}

