'use client'
// People waiting for a slot, and people who left the configurator halfway.
import { usePoll } from '../../ui/usePoll'
import { API, call, ago, typeName, type BoardOrder, type DraftRow, type ShopConfig, type Waiter } from './lib'

export default function WaitingPane({ cfg, orders, say, toast }: { cfg: ShopConfig | undefined; orders: BoardOrder[]; say: (t: string) => void; toast: (t: string) => void }) {
  const wl = usePoll<{ waitlist: Waiter[] }>(`${API}/waitlist`, 8000)
  const dr = usePoll<{ drafts: DraftRow[] }>(`${API}/drafts`, 15000)
  const names = new Map(orders.map((o) => [o.clientId, o.client.name]))
  const list = wl.data?.waitlist ?? []
  const drafts = dr.data?.drafts ?? []

  const notify = async () => {
    const r = await call(`${API}/waitlist`, 'POST')
    if (!r.ok) toast(r.error ?? 'that did not work')
    else say(r.notified ? `told ${r.notified} people there is room ♡` : 'nobody is waiting')
  }
  const drop = async (id: string) => {
    const r = await call(`${API}/waitlist?clientId=${encodeURIComponent(id)}`, 'DELETE')
    if (!r.ok) toast(r.error ?? 'that did not work')
    else { say('taken off the list'); wl.refresh() }
  }

  return (
    <div className="shop">
      <section>
        <span className="kick">waitlist · first in, first out</span>
        {list.length === 0 && <p className="none">nobody is waiting</p>}
        {list.map((w) => (
          <div key={w.clientId} className="srow">
            <b>#{w.place}</b>
            {w.client?.avatar ? <img className="pfp" src={w.client.avatar} alt="" /> : <span className="pfp ph">{(w.client?.name ?? '?').slice(0, 1)}</span>}
            <span>{w.client?.name ?? 'new here'}</span><span className="dim">{ago(w.joinedAt)}</span>
            <button className="open" onClick={() => drop(w.clientId)}>remove</button>
          </div>
        ))}
        <button className="add" onClick={notify} disabled={!list.length}>notify all when it opens</button>
      </section>
      <section>
        <span className="kick">left halfway</span>
        {drafts.length === 0 && <p className="none">no open configurators</p>}
        {drafts.map((d) => (
          <div key={d.clientId} className="srow">
            <b>{names.get(d.clientId) ?? 'someone'}</b>
            <span>{d.type ? typeName(cfg, d.type) : 'no type yet'}</span>
            <span className="dim">{d.idea ? `“${d.idea.slice(0, 40)}${d.idea.length > 40 ? '…' : ''}”` : d.refs ? `${d.refs} reference${d.refs > 1 ? 's' : ''}` : 'just looking'}</span>
            <span className="dim">{ago(d.updatedAt)}</span>
          </div>
        ))}
      </section>
    </div>
  )
}
