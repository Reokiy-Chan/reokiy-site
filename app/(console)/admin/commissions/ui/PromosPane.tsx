'use client'
// Special promotions: percent or fixed discounts (automatic or with a code), gift codes for a free image, and welcome popups.
// Each promotion saves on its own through /api/admin/commissions/promos; the codes themselves live in the codes system.
import { useCallback, useEffect, useState } from 'react'
import { API, call } from './lib'
import { Euro, Num } from './bits'
import type { Promo } from '@/app/lib/commissions/types'

type Row = Promo & { uses?: number }
type TypeRef = { key: string; name: string }
const KINDS: Promo['kind'][] = ['percent', 'fixed', 'gift', 'welcome']
const BLANK: Promo = { id: '', name: '', enabled: true, kind: 'percent', value: 10, mode: 'auto', types: [], start: null, end: null, code: '', image: '', maxUses: null, popup: null }

// datetime-local works in local time, the saved value is a timestamp
const toLocal = (t: number | null) => (t === null ? '' : new Date(t - new Date(t).getTimezoneOffset() * 60_000).toISOString().slice(0, 16))
const fromLocal = (v: string) => (v ? new Date(v).getTime() : null)
const state = (p: Promo, now: number) => (!p.enabled ? 'off' : p.start !== null && now < p.start ? 'scheduled' : p.end !== null && now >= p.end ? 'over' : 'running')

export default function PromosPane({ saved, toast }: { saved: (text: string) => void; toast: (t: string) => void }) {
  const [rows, setRows] = useState<Row[] | null>(null)
  const [types, setTypes] = useState<TypeRef[]>([])
  const [edit, setEdit] = useState<Promo | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const r = await fetch(`${API}/promos`, { cache: 'no-store' }).then((x) => (x.ok ? x.json() : null)).catch(() => null)
    if (r) { setRows(r.promos); setTypes(r.types) }
  }, [])
  useEffect(() => { void load() }, [load])

  const save = async (p: Promo, text: string) => {
    setBusy(true)
    const r = await call(`${API}/promos`, 'POST', p.id ? p : { ...p, id: undefined })
    setBusy(false)
    if (!r.ok) return void toast(r.error ?? 'that did not save')
    saved(text)
    setEdit(null)
    void load()
  }
  const del = async (p: Row) => {
    if (!window.confirm(`delete "${p.name}"${p.code ? ` and its code ${p.code}` : ''}?`)) return
    const r = await call(`${API}/promos?id=${p.id}`, 'DELETE')
    if (!r.ok) return void toast(r.error ?? 'that did not work')
    saved('promotion deleted')
    void load()
  }
  const now = Date.now()
  const set = (patch: Partial<Promo>) => setEdit((e) => e && { ...e, ...patch })
  const coded = edit && (edit.kind === 'gift' || (edit.kind !== 'welcome' && edit.mode === 'code'))

  return (
    <div className="shop">
      <section>
        <span className="kick">promotions</span>
        {!rows && <p className="none">loading…</p>}
        {rows && !rows.length && <p className="none">no promotions yet. start one on the right ♡</p>}
        {rows?.map((p) => (
          <div key={p.id} className="srow">
            <b>{p.name}</b>
            <span className="act">{state(p, now)}</span>
            <span className="dim">
              {p.kind === 'percent' ? `${p.value}% off` : p.kind === 'fixed' ? `€${p.value / 100} off` : p.kind === 'gift' ? 'free image' : 'welcome popup'}
              {p.code ? ` · ${p.code} · ${p.uses ?? 0}${p.maxUses ? `/${p.maxUses}` : ''} used` : p.kind === 'welcome' ? '' : ' · automatic'}
            </span>
            <button className="open" onClick={() => setEdit(p)}>edit</button>
            <button className="open" onClick={() => save({ ...p, enabled: !p.enabled }, p.enabled ? 'promotion off' : 'promotion on ♡')}>{p.enabled ? 'disable' : 'enable'}</button>
            <button className="open" onClick={() => void del(p)}>delete</button>
          </div>
        ))}
        {!edit && <div className="acts"><button className="add" onClick={() => setEdit({ ...BLANK })}>+ promotion</button></div>}
      </section>

      <section>
        {edit ? (
          <>
            <span className="kick">{edit.id ? 'edit promotion' : 'new promotion'}</span>
            <div className="tedit">
              <label>name<input value={edit.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} /></label>
              <label>kind
                <select value={edit.kind} onChange={(e) => set({ kind: e.target.value as Promo['kind'], mode: e.target.value === 'gift' ? 'code' : 'auto', popup: e.target.value === 'welcome' && !edit.popup ? { title: '', body: '' } : edit.popup })}>
                  {KINDS.map((k) => <option key={k} value={k}>{k === 'percent' ? 'percent off' : k === 'fixed' ? 'euros off' : k === 'gift' ? 'gift code (free image)' : 'welcome popup only'}</option>)}
                </select>
              </label>
              {edit.kind === 'percent' && <label>percent off<Num value={edit.value} min={1} max={100} int onChange={(n) => set({ value: n })} /></label>}
              {edit.kind === 'fixed' && <label>euros off<Euro cents={edit.value} onChange={(c) => set({ value: Math.max(1, c) })} /></label>}
              {(edit.kind === 'percent' || edit.kind === 'fixed') && (
                <label>how
                  <select value={edit.mode} onChange={(e) => set({ mode: e.target.value as Promo['mode'] })}>
                    <option value="auto">automatic (old price struck through)</option>
                    <option value="code">with a code</option>
                  </select>
                </label>
              )}
              {edit.kind === 'gift' && <label>image link<input value={edit.image} placeholder="https://… or /images/…" onChange={(e) => set({ image: e.target.value })} /></label>}
              {coded && <label>code<input value={edit.code} maxLength={32} placeholder="SUMMER20" onChange={(e) => set({ code: e.target.value.toUpperCase() })} /></label>}
              {coded && <label>uses (empty is unlimited)<Num value={edit.maxUses ?? 0} min={0} max={1_000_000} int onChange={(n) => set({ maxUses: n === 0 ? null : n })} /></label>}
              <label>starts<input type="datetime-local" value={toLocal(edit.start)} onChange={(e) => set({ start: fromLocal(e.target.value) })} /></label>
              <label>ends<input type="datetime-local" value={toLocal(edit.end)} onChange={(e) => set({ end: fromLocal(e.target.value) })} /></label>
              {edit.kind !== 'welcome' && edit.kind !== 'gift' && (
                <div className="rights"><span className="kick">covers</span>
                  {types.map((t) => (
                    <label key={t.key}><input type="checkbox" checked={edit.types.includes(t.key)} onChange={(e) => set({ types: e.target.checked ? [...edit.types, t.key] : edit.types.filter((k) => k !== t.key) })} /> {t.name}</label>
                  ))}
                  <small className="hint">none ticked covers every type</small>
                </div>
              )}
              {edit.kind !== 'welcome' && (
                <div className="rights">
                  <label><input type="checkbox" checked={!!edit.popup} onChange={(e) => set({ popup: e.target.checked ? { title: '', body: '' } : null })} /> show a popup to visitors</label>
                </div>
              )}
              {edit.popup && <label>popup title<input value={edit.popup.title} maxLength={80} onChange={(e) => set({ popup: { ...edit.popup!, title: e.target.value } })} /></label>}
              {edit.popup && <label>popup text ({'{code}'} is replaced by the code)<textarea rows={3} value={edit.popup.body} maxLength={400} onChange={(e) => set({ popup: { ...edit.popup!, body: e.target.value } })} /></label>}
              {coded && <small className="hint">a code is only shown to visitors when the popup is on. Without a popup, you give the code out yourself.</small>}
            </div>
            <div className="acts">
              <button className="add" onClick={() => setEdit(null)}>cancel</button>
              <button className="savebtn on" disabled={busy || !edit.name.trim()} onClick={() => void save(edit, edit.id ? 'promotion saved ♡' : 'promotion created ♡')}>{busy ? 'saving…' : 'save'}</button>
            </div>
          </>
        ) : <p className="none">pick a promotion to edit, or start a new one.</p>}
      </section>
    </div>
  )
}
