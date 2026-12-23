'use client'
// The shop settings, in two tabs: «prices» (types, extras, rights prices) and «rules» (slots, statuses, payment methods). Each block saves on its own through PATCH /config.
// Limits of the API: types can be edited but not added or removed, and their steps and fields are read-only here.
import { useEffect, useState } from 'react'
import { API, call, type ShopConfig, type Status, type TypeConfig } from './lib'
import type { Field, Opt } from '@/app/lib/commissions/types'
import { AVATAR_INTERNAL_DAYS, AVATAR_PUBLIC_DAYS } from '@/app/lib/commissions/deadlines'
import { useDraft } from './useDraft'
import { Euro, Num, Save } from './bits'

const ACTS: Status['act'][] = [null, 'kick', 'stamp', 'mail', 'push', 'curtain', 'throw']
type SRow = { id?: string; label: string; client: string; act: Status['act']; active: boolean; finished: boolean }

export default function ShopPane({ part, cfg, saved, toast }: { part: 'prices' | 'rules'; cfg: ShopConfig; saved: (text: string) => void; toast: (t: string) => void }) {
  const real = cfg.statuses.filter((s) => s.id !== 'cancelled')
  const [rows, setRows, rowsDirty] = useDraft<SRow[]>(real.map(({ id, label, client, act, active, finished }) => ({ id, label, client, act, active, finished })))
  const [cap, setCap, capDirty] = useDraft({ max: cfg.capacity.max, perClient: cfg.capacity.perClient, autoClose: cfg.capacity.autoClose, estimate: cfg.capacity.estimate, jpyToEur: cfg.jpyToEur })
  const [types, setTypes, typesDirty] = useDraft<TypeConfig[]>(cfg.types)
  const [rights, setRights, rightsDirty] = useDraft({ usage: cfg.usage, gallery: cfg.gallery })
  const [pay, setPay, payDirty] = useDraft(cfg.payMethods)
  const [from, setFrom] = useState<number | null>(null)
  const [openType, setOpenType] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { setFrom(null) }, [cfg.statuses.length])

  const save = async (body: Record<string, unknown>, text: string) => {
    setBusy(true)
    const r = await call(`${API}/config`, 'PATCH', body)
    setBusy(false)
    if (!r.ok) toast(r.error ?? 'that did not save')
    else saved(text)
  }
  const patchRow = (i: number, p: Partial<SRow>) => setRows((rs) => rs.map((r, k) => (k === i ? { ...r, ...p } : r)))
  // only one status is the finished one: ticking it moves the tick
  const finish = (i: number) => setRows((rs) => rs.map((r, k) => ({ ...r, finished: k === i })))
  const [over, setOver] = useState<number | null>(null)
  const move = (to: number) => {
    if (from === null || from === to || to === 0) return setFrom(null)
    setRows((rs) => { const n = [...rs]; const [x] = n.splice(from, 1); n.splice(to, 0, x); return n })
    setFrom(null)
  }
  const setType = (key: string, p: Partial<TypeConfig>) => setTypes((ts) => ts.map((t) => (t.key === key ? { ...t, ...p } : t)))
  const setField = (key: string, id: string, f: (x: Field) => Field) => setTypes((ts) => ts.map((t) => (t.key === key ? { ...t, steps: t.steps.map((st) => ({ ...st, fields: st.fields.map((x) => (x.id === id ? f(x) : x)) })) } : t)))
  const est = cap.estimate
  const manual = est !== 'auto'
  const estDirty = JSON.stringify(cap.estimate) !== JSON.stringify(cfg.capacity.estimate)

  return (
    <div className="shop">
      {part === 'rules' && (
      <section>
        <details className="adv"><summary className="kick">advanced · the steps an order goes through (drag to reorder)</summary>
        {rows.map((s, i) => (
          <div key={s.id ?? `new-${i}`} className={`srow${from === i ? ' lifted' : ''}${over === i && from !== null && from !== i && i > 0 ? (from < i ? ' into-after' : ' into-before') : ''}`}
            onDragOver={(e) => { if (from !== null) { e.preventDefault(); setOver(i) } }} onDrop={(e) => { e.preventDefault(); move(i); setOver(null) }}>
            {/* only the handle drags: a draggable row would swallow clicks and text selection in its inputs */}
            <i className="grip" draggable={i > 0} title={i === 0 ? 'the first status stays first' : 'drag to reorder'}
              onDragStart={(e) => { setFrom(i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); const row = e.currentTarget.parentElement; if (row) e.dataTransfer.setDragImage(row, 20, 20) }}
              onDragEnd={() => { setFrom(null); setOver(null) }} style={i === 0 ? { opacity: 0.25, cursor: 'default' } : undefined} />
            <input className="nm" value={s.label} maxLength={30} onChange={(e) => patchRow(i, { label: e.target.value })} aria-label="status name" />
            <select className="act" value={s.act ?? ''} onChange={(e) => patchRow(i, { act: (e.target.value || null) as Status['act'] })} aria-label="what she does">
              {ACTS.map((a) => <option key={a ?? 'none'} value={a ?? ''}>{a ?? 'no act'}</option>)}
            </select>
            <input className="cl" value={s.client} maxLength={120} onChange={(e) => patchRow(i, { client: e.target.value })} aria-label="what the client reads" placeholder="what they read" />
            <label><input type="checkbox" checked={s.active} onChange={(e) => patchRow(i, { active: e.target.checked })} /> active</label>
            <label><input type="radio" name="fin" checked={s.finished} onChange={() => finish(i)} /> finished</label>
          </div>
        ))}
        <div className="srow lock"><i className="grip" style={{ opacity: 0.25, cursor: 'default' }} /><b>cancelled</b><span className="act">no act</span><span className="dim">always last, frees the slot</span></div>
        <div className="acts">
          <button className="add" onClick={() => setRows((rs) => [...rs, { label: 'new status', client: '', act: null, active: false, finished: false }])} disabled={rows.length >= 11}>+ status</button>
          <Save dirty={rowsDirty} busy={busy} onClick={() => save({ statuses: rows }, 'statuses saved ♡')} />
        </div>
      </details>
      </section>
      )}

      <section>
{part === 'rules' && (
<>
        <span className="kick">capacity</span>
        <div className="knobs">
          <label><Num value={cap.max} min={1} max={50} int onChange={(n) => setCap({ ...cap, max: n })} /><small>slots</small></label>
          <label><Num value={cap.perClient} min={1} max={10} int onChange={(n) => setCap({ ...cap, perClient: n })} /><small>per client</small></label>
          <label><button type="button" onClick={() => setCap({ ...cap, estimate: manual ? 'auto' : Object.fromEntries(types.map((t) => [t.key, 7])) })}>{manual ? 'by hand' : 'auto'}</button><small>estimate</small></label>
          <label><Num value={cap.jpyToEur} min={0.0001} max={0.9999} onChange={(n) => setCap({ ...cap, jpyToEur: n })} /><small>¥ → €</small></label>
        </div>
        <div className="srow"><label className="first"><input type="checkbox" checked={cap.autoClose} onChange={(e) => setCap({ ...cap, autoClose: e.target.checked })} /> close the shop by itself when every slot is taken</label></div>
        <div className="acts"><Save dirty={capDirty} busy={busy} onClick={() => save({ capacity: { max: cap.max, perClient: cap.perClient, autoClose: cap.autoClose, estimate: cap.estimate }, jpyToEur: cap.jpyToEur }, 'capacity saved ♡')} /></div>
</>
)}

{part === 'prices' && (
<>
        <span className="kick">types</span>
        {types.map((t) => {
          const fields = t.steps.reduce((n, s) => n + s.fields.length, 0)
          const on = openType === t.key
          return (
            <div key={t.key} className={`tcard ${on ? 'on' : ''}`}>
              <div className="srow">
                <b>{t.name}</b><span>{t.pricing === 'quote' ? 'quote · from ' : 'fixed · '}€{t.baseCents / 100}</span>
                <span className="dim">{t.steps.map((s) => s.title).join(', ')} · {fields} fields</span>
                <button className="open" onClick={() => setOpenType(on ? null : t.key)}>{on ? 'done' : 'edit →'}</button>
              </div>
              {on && (
                <div className="tedit">
                  <label>name<input value={t.name} maxLength={60} onChange={(e) => setType(t.key, { name: e.target.value })} /></label>
                  {t.key === 'edit' ? <>
                    <label>internal target <span>{AVATAR_INTERNAL_DAYS} days after deposit</span></label>
                    <label>customer estimate <span>{AVATAR_PUBLIC_DAYS} days after deposit</span></label>
                  </> : <label>how long<input value={t.time} maxLength={60} onChange={(e) => setType(t.key, { time: e.target.value })} /></label>}
                  <label>pricing<select value={t.pricing} onChange={(e) => setType(t.key, { pricing: e.target.value as TypeConfig['pricing'] })}><option value="fixed">fixed</option><option value="quote">quote</option></select></label>
                  <label>{t.pricing === 'quote' ? 'from' : 'price'} €<Euro cents={t.baseCents} onChange={(c) => setType(t.key, { baseCents: c })} /></label>
                  <label>extra round €<Euro cents={t.roundCents} onChange={(c) => setType(t.key, { roundCents: c })} /></label>
                  {manual && t.key !== 'edit' && <label>days<Num value={(est as Record<string, number>)[t.key] ?? 7} min={1} max={365} int onChange={(n) => setCap({ ...cap, estimate: { ...(est as Record<string, number>), [t.key]: n } })} /></label>}
                  <div className="rights"><span className="kick">rights they pick</span>
                    <label><input type="checkbox" checked={t.rights.usage} onChange={(e) => setType(t.key, { rights: { ...t.rights, usage: e.target.checked } })} /> usage and gallery</label>
                    <label><input type="checkbox" checked={t.rights.license} onChange={(e) => setType(t.key, { rights: { ...t.rights, license: e.target.checked } })} /> model license</label>
                  </div>
                  {t.extras.map((x) => <label key={x.id}>{x.label} €<Euro cents={x.priceCents} onChange={(c) => setType(t.key, { extras: t.extras.map((y) => (y.id === x.id ? { ...y, priceCents: c } : y)) })} /></label>)}
                  {t.steps.flatMap((st) => st.fields).map((f) => (
                    <div key={f.id} className="fprice">
                      {f.number && <label>{f.label}: +€<Euro cents={f.number.eachCents} onChange={(c) => setField(t.key, f.id, (x) => ({ ...x, number: x.number && { ...x.number, eachCents: c } }))} /> per {f.number.step > 1 ? f.number.step + ' ' : ''}{f.number.unit.replace(/s$/, '')}</label>}
                      {f.kind === 'checkbox' && <label>{f.label} €<Euro cents={f.priceCents ?? 0} onChange={(c) => setField(t.key, f.id, (x) => ({ ...x, priceCents: c }))} /></label>}
                      {(f.kind === 'choice' || f.kind === 'multi') && f.options?.some((o) => o.priceCents !== undefined) && f.options.map((o) => <label key={o.id}>{o.label} €<Euro cents={o.priceCents ?? 0} onChange={(c) => setField(t.key, f.id, (x) => ({ ...x, options: x.options?.map((y) => (y.id === o.id ? { ...y, priceCents: c } : y)) }))} /></label>)}
                    </div>
                  ))}
                  <small className="hint">steps and fields are read-only for now: they change in the code, prices and wording here.</small>
                </div>
              )}
            </div>
          )
        })}
        <div className="acts"><Save dirty={typesDirty || estDirty} busy={busy} onClick={() => save({ types: types.map(({ key, name, time, pricing, baseCents, roundCents, rights, extras, steps }) => ({ key, name, time, pricing, baseCents, roundCents, rights, extras: extras.map(({ id, priceCents }) => ({ id, priceCents })), fields: steps.flatMap((st) => st.fields).map((f) => ({ id: f.id, eachCents: f.number?.eachCents, priceCents: f.kind === 'checkbox' ? f.priceCents : undefined, options: f.options?.filter((o) => o.priceCents !== undefined).map((o) => ({ id: o.id, priceCents: o.priceCents })) })) })), capacity: { estimate: cap.estimate } }, 'types saved ♡')} /></div>
</>
)}

{part === 'prices' && (
<>
        <span className="kick">rights prices</span>
        {(['usage', 'gallery'] as const).map((k) => (
          <div key={k} className="srow">{k === 'usage' ? 'usage' : 'gallery'}:{rights[k].map((o: Opt) => <label key={o.id}>{o.label} €<Euro cents={o.priceCents ?? 0} onChange={(c) => setRights({ ...rights, [k]: rights[k].map((y: Opt) => (y.id === o.id ? { ...y, priceCents: c } : y)) })} /></label>)}</div>
        ))}
        <div className="acts"><Save dirty={rightsDirty} busy={busy} onClick={() => save({ usage: rights.usage.map(({ id, priceCents }) => ({ id, priceCents: priceCents ?? 0 })), gallery: rights.gallery.map(({ id, priceCents }) => ({ id, priceCents: priceCents ?? 0 })) }, 'rights prices saved ♡')} /></div>
</>
)}

{part === 'rules' && (
<>
        <span className="kick">pay with</span>
        {pay.map((m, i) => (
          <div key={i} className="srow">
            <input className="nm" value={m.name} maxLength={40} placeholder="paypal" onChange={(e) => setPay(pay.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))} />
            <input className="cl" value={m.link} maxLength={300} placeholder="https://paypal.me/…" onChange={(e) => setPay(pay.map((x, k) => (k === i ? { ...x, link: e.target.value } : x)))} />
            <input className="cl" value={m.note} maxLength={200} placeholder="a note for them" onChange={(e) => setPay(pay.map((x, k) => (k === i ? { ...x, note: e.target.value } : x)))} />
            <button className="open" onClick={() => setPay(pay.filter((_, k) => k !== i))} aria-label="remove">remove</button>
          </div>
        ))}
        <div className="acts">
          <button className="add" onClick={() => setPay([...pay, { name: '', link: '', note: '' }])} disabled={pay.length >= 10}>+ method</button>
          <Save dirty={payDirty} busy={busy} onClick={() => save({ payMethods: pay }, 'payment methods saved ♡')} />
        </div>
</>
)}
      </section>
    </div>
  )
}
