'use client'
// The commissions room in the admin console. Same frame as the console: the lit wall on top,
// the tilted deck below. The wall shows the board (or the order, the shop, the people waiting);
// the deck holds the order's controls: price, payments, thread, preview, delivery.
import { useState, type DragEvent } from 'react'
import '../../../../(console)/admin/console.css'
import './admin.css'

const PIC = (n: number) => `/images/journey/bg${n}.webp`
type O = { n: number; who: string; pic: number; type: 'photo' | 'edit' | 'video'; total: number; paid: 0 | 1 | 2; st: number; tags: string[]; unread?: number; dm?: boolean; skip?: boolean; need?: string; quote?: 'waiting' | 'sent' }
const STATUSES = [
  { k: 'new', act: null, active: false }, { k: 'in line', act: 'kick', active: true }, { k: 'deposit paid', act: 'stamp', active: true },
  { k: 'in work', act: 'push', active: true }, { k: 'preview', act: 'curtain', active: true }, { k: 'delivered', act: 'throw', active: false, done: true },
]
const START: O[] = [
  { n: 47, who: 'yuzu.exe', pic: 3, type: 'edit', total: 0, paid: 0, st: 0, tags: ['manuka'], quote: 'waiting' },
  { n: 46, who: 'kumo', pic: 5, type: 'photo', total: 34, paid: 0, st: 0, tags: [] },
  { n: 45, who: 'pastel_rin', pic: 2, type: 'video', total: 75, paid: 0, st: 1, tags: [], skip: true },
  { n: 43, who: 'mochi.vr', pic: 1, type: 'photo', total: 55, paid: 1, st: 2, tags: ['pastel hoodie'], unread: 2, need: 'dec 1' },
  { n: 41, who: 'neko_tea', pic: 6, type: 'edit', total: 80, paid: 1, st: 3, tags: ['karin', 'bunny ears'], dm: true },
  { n: 39, who: 'sora', pic: 4, type: 'photo', total: 25, paid: 1, st: 4, tags: [] },
  { n: 36, who: 'lumi', pic: 7, type: 'video', total: 60, paid: 2, st: 5, tags: [] },
]
const TYPE = { photo: 'photo set', edit: 'avatar edit', video: 'custom video' }
type Ch = 'board' | 'order' | 'shop' | 'waiting' | 'content'
const eur = (v: number) => `€${Number.isInteger(v) ? v : v.toFixed(2)}`

export default function CommissionsRoom() {
  const [orders, setOrders] = useState(START)
  const [ch, setCh] = useState<Ch>('board')
  const [sel, setSel] = useState(43)
  const [open, setOpen] = useState(true)
  const [say, setSay] = useState({ t: 'two new orders since this morning ♡', n: 0 })
  const [drag, setDrag] = useState<number | null>(null)
  const [stamp, setStamp] = useState<number | null>(null)
  const [msg, setMsg] = useState('')
  const [code, setCode] = useState<string | null>(null)
  const o = orders.find((x) => x.n === sel)!
  const talk = (t: string) => setSay((s) => ({ t, n: s.n + 1 }))
  const move = (n: number, st: number) => { setOrders((xs) => xs.map((x) => (x.n === n ? { ...x, st } : x))); talk(`#00${n} → ${STATUSES[st].k}. she'll tell them ♡`) }
  const active = orders.filter((x) => STATUSES[x.st].active).length
  const drop = (st: number) => (e: DragEvent) => { e.preventDefault(); if (drag !== null) move(drag, st); setDrag(null) }
  const pay = (k: 1 | 2) => { setOrders((xs) => xs.map((x) => (x.n === sel ? { ...x, paid: k, st: k === 1 ? Math.max(x.st, 2) : x.st } : x))); setStamp(k); setTimeout(() => setStamp(null), 900); talk('paid! *stamp*') }

  return (
    <div className="console cmr">
      <div className="top">
        <span className="logo">reokiy</span>
        <span className="onair" aria-pressed="false">on air</span>
        <div className="r"><span className="status"><span className="led" />all quiet</span><span className="pfp avbtn" style={{ background: 'var(--rose)' }} /></div>
      </div>

      {/* the wall: channels across the top, the shop sign on the right */}
      <div className="wallscr cmwall">
        <nav className="chans">
          {(['board', 'order', 'shop', 'waiting', 'content'] as Ch[]).map((c) => <button key={c} className={ch === c ? 'on' : ''} onClick={() => setCh(c)}>{c === 'order' ? `#00${sel}` : c}{c === 'waiting' && <em>12</em>}</button>)}
        </nav>
        <button className={`sign ${open ? '' : 'shut'}`} onClick={() => { setOpen((v) => !v); talk(open ? 'closed. the waitlist takes over' : 'open again ♡') }} title="flip the sign">
          <b>{open ? 'open' : 'closed'}</b>
          <span className="pills">{Array.from({ length: 5 }, (_, i) => <i key={i} className={i < active ? 'on' : ''} />)}</span>
          <small>{active} of 5 slots · bot <i className="led off" /> offline</small>
        </button>

        {ch === 'board' && (
          <div className="board">
            {STATUSES.map((s, k) => (
              <section key={s.k} className={`col ${drag !== null ? 'drop' : ''}`} onDragOver={(e) => e.preventDefault()} onDrop={drop(k)}>
                <header><span className="kick">{s.k}</span><b>{orders.filter((x) => x.st === k).length}</b>{s.active && <i className="act" title="counts as active" />}</header>
                {orders.filter((x) => x.st === k).map((x) => (
                  <article key={x.n} className={`card ${x.n === sel ? 'sel' : ''}`} draggable onDragStart={() => setDrag(x.n)} onDragEnd={() => setDrag(null)} onClick={() => { setSel(x.n); setCh('order'); talk(`#00${x.n}, ${x.who}`) }}>
                    <div className="h"><img className="pfp" src={PIC(x.pic)} alt="" /><b>#00{x.n}</b><span className="dim">{x.who}</span>{x.unread ? <em className="un">{x.unread}</em> : null}</div>
                    <div className="m"><span className={`ty ${x.type}`}>{TYPE[x.type]}</span>{x.quote ? <span className="q">quote · {x.quote}</span> : <span>{eur(x.total)} <i className={`pb p${x.paid}`} /></span>}</div>
                    {(x.tags.length > 0 || x.skip || x.need || x.dm) && (
                      <div className="t">
                        {x.skip && <span className="skip">skip the line</span>}
                        {x.need && <span>by {x.need}</span>}
                        {x.tags.map((t) => <span key={t} className="booth">{t}</span>)}
                        {x.dm && <span className="bad">dm not delivered</span>}
                      </div>
                    )}
                    {k < STATUSES.length - 1 && <button className="next" onClick={(e) => { e.stopPropagation(); move(x.n, k + 1) }} title={`move to ${STATUSES[k + 1].k}`}>→</button>}
                  </article>
                ))}
              </section>
            ))}
          </div>
        )}

        {ch === 'order' && (
          <div className="order">
            <div className="oh">
              <span className="kick">{TYPE[o.type]} · ordered nov 18 · {o.who}</span>
              <b className="g">#00{o.n}</b>
              <div className="steps">{STATUSES.map((s, k) => <button key={s.k} className={k < o.st ? 'done' : k === o.st ? 'now' : ''} onClick={() => move(o.n, k)}>{s.k}</button>)}</div>
            </div>
            <div className="od">
              <section><span className="kick">their idea</span><p>a sunset on a rooftop, me sitting on the edge with my legs hanging, soft and a little sad ♡</p></section>
              <section className="facts">
                <span><small>photos</small><b>8</b></span><span><small>format</small><b>4:5 · 9:16</b></span><span><small>cast</small><b>reokiy, mira</b></span>
                <span><small>where</small><b>their world</b></span><span><small>session</small><b>sat 21:00 cet</b></span><span><small>usage</small><b>socials</b></span>
                <span><small>gallery</small><b>after 30 days</b></span><span><small>credit</small><b>@mochi.vr</b></span>
              </section>
              <section><span className="kick">references · 4</span><div className="refs">{[2, 5, 6, 3].map((r) => <i key={r} style={{ backgroundImage: `url(${PIC(r)})` }} />)}</div></section>
              <span className="edit">edit their order</span>
            </div>
          </div>
        )}

        {ch === 'shop' && (
          <div className="shop">
            <section>
              <span className="kick">statuses · drag to reorder</span>
              {STATUSES.map((s) => (
                <div key={s.k} className="srow"><i className="grip" /><b>{s.k}</b><span className="act">{s.act ?? 'no act'}</span><label><input type="checkbox" defaultChecked={s.active} /> active</label><label><input type="checkbox" defaultChecked={!!s.done} /> finished</label></div>
              ))}
              <button className="add">+ status</button>
            </section>
            <section>
              <span className="kick">capacity</span>
              <div className="knobs">
                <label><b>5</b><small>slots</small></label><label><b>1</b><small>per client</small></label><label><b>auto</b><small>estimate</small></label><label><b>0.0062</b><small>¥ → €</small></label>
              </div>
              <span className="kick">types</span>
              {[['photo set', 'fixed · €25', 'the shoot · 5 fields'], ['avatar edit', 'quote · from €40', 'the model · 5 fields'], ['custom video', 'fixed · €60', 'the shoot · 5 fields']].map(([a, b, c]) => <div key={a} className="srow"><b>{a}</b><span>{b}</span><span className="dim">{c}</span><span className="open">edit →</span></div>)}
              <span className="kick">pay with</span>
              <div className="srow"><b>paypal</b><span className="dim">paypal.me/[handle]</span></div><div className="srow"><b>ko-fi</b><span className="dim">ko-fi.com/[handle]</span></div>
            </section>
          </div>
        )}

        {ch === 'waiting' && (
          <div className="shop">
            <section>
              <span className="kick">waitlist · first in, first out</span>
              {['bunbun', 'aki_vr', 'hoshi', 'momo'].map((w, k) => <div key={w} className="srow"><b>#{k + 1}</b><img className="pfp" src={PIC((k % 7) + 1)} alt="" /><span>{w}</span><span className="dim">{k + 2} days</span></div>)}
              <button className="add">notify all when it opens</button>
            </section>
            <section>
              <span className="kick">left halfway</span>
              {[['tofu', 'photo set', 'references', '2 h'], ['kiri', 'avatar edit', 'the model', '1 day']].map(([a, b, c, d]) => <div key={a} className="srow"><b>{a}</b><span>{b}</span><span className="dim">stopped at {c}</span><span className="dim">{d}</span></div>)}
            </section>
          </div>
        )}

        {ch === 'content' && (
          <div className="shop">
            <section><span className="kick">faq</span>{['how do i pay?', 'can i bring my own world?', 'how long does it take?'].map((q) => <div key={q} className="srow"><b>{q}</b><span className="open">edit →</span></div>)}<button className="add">+ question</button></section>
            <section><span className="kick">pages</span><div className="srow"><b>terms</b><span className="dim">edited nov 20</span><span className="open">edit →</span></div><div className="srow"><b>model license</b><span className="dim">not written yet</span><span className="open">write →</span></div></section>
          </div>
        )}
      </div>

      <div className="deckwrap">
        <div className="opwin"><div className="bubble" key={say.n}>{say.t}</div><div className="capsule" aria-hidden="true" /></div>
        <div className="deck">
          <div className="ledrow" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <span className="led" key={i} />)}</div>
          <nav className="keys">
            {['home', 'rewards', 'raffles', 'accounts', 'commissions', 'calendar', 'stats', 'security', 'crew & alerts'].map((k) => <span key={k} className="key" aria-current={k === 'commissions' ? 'page' : undefined}>{k}</span>)}
          </nav>
          <div className="mods cmmods">
            <div className="mod">
              <span className="kick"><span>price · #00{o.n}</span><span>{o.quote ? 'quote' : 'fixed'}</span></span>
              <div className="receipt">
                <h4>{eur(o.total || 40)}</h4>
                <div className="ln"><span>base · 5 photos</span><span>€25</span></div>
                <div className="ln"><span>+3 photos</span><span>€9</span></div>
                <div className="ln"><span>skip the line</span><span>€15</span></div>
                <div className="ln"><span>raw files</span><span>€6</span></div>
              </div>
              <div className="adj"><input placeholder="adjust to €…" /><input placeholder="why" /><button>set</button></div>
            </div>
            <div className="mod">
              <span className="kick"><span>payments</span><span>{eur(((o.total || 0) / 2) * o.paid)} paid</span></span>
              {([1, 2] as const).map((k) => (
                <div key={k} className={`pay ${o.paid >= k ? 'ok' : ''}`}>
                  <div><b>{k === 1 ? 'deposit' : 'the rest'}</b><small>{o.paid >= k ? 'paypal · nov 20' : k === 1 ? 'they said they paid · 2 h ago' : 'after the preview'}</small></div>
                  <span>{eur((o.total || 0) / 2)}</span>
                  {o.paid >= k ? <span className={`stamp ${stamp === k ? 'hit' : ''}`}>paid</span> : <button onClick={() => pay(k)} disabled={k === 2 && o.paid < 1}>mark paid</button>}
                </div>
              ))}
            </div>
            <div className="mod">
              <span className="kick"><span>thread</span><span>{o.dm ? 'dm failed' : 'dms ok'}</span></span>
              <div className="thread">
                <p className="you"><b>{o.who}</b>can she wear the pastel hoodie?<small>21:06</small></p>
                <p className="me"><b>you</b>starting tonight! rooftop world okay?<small>18:32 · dm ✓</small></p>
                <p className="you"><b>{o.who}</b>yes!! ♡<small>18:40</small></p>
              </div>
              <form onSubmit={(e) => { e.preventDefault(); if (msg.trim()) { talk('sent to their dms and the order page'); setMsg('') } }}><input value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="write to them…" /><button>send</button></form>
            </div>
            <div className="mod">
              <span className="kick"><span>preview</span><span>round 1 of 2</span></span>
              <div className="drop"><span>drop photos or a video</span><small>watermarked and lowered before they see it</small></div>
              <div className="rounds"><i className="used" /><i /><small>third round +€8</small></div>
            </div>
            <div className="mod">
              <span className="kick"><span>deliver</span><span>{code ? 'sent' : 'not yet'}</span></span>
              {code ? <div className="lcd"><b>{code}</b>bound to {o.who} · single use</div> : <form onSubmit={(e) => { e.preventDefault(); setCode(`RK-00${o.n}-MANGO`); talk('catch! ♡') }}><input placeholder="full-size link (drive, mega)" /><button>make the code</button></form>}
              <div className="client"><span className="kick">client</span><small>2 orders · last nov 2</small><button className="ban">ban…</button></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
