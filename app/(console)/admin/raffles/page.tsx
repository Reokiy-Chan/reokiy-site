'use client'
// The raffles room: make a raffle, watch who is in, remove people, draw winners (one click per winner), end or delete it.
// Uses the existing /api/admin/raffles routes; the public site reads the same raffles through /api/raffles/current.
import { useState } from 'react'
import { Wall, Mods, useShell } from '../ui/Shell'
import { usePoll } from '../ui/usePoll'
import { Save } from '../commissions/ui/bits'
import type { RedeemCode } from '@/app/lib/codes'
import '../commissions/commissions.css'

type Entry = { discordUsername: string; enteredAt: string }
type Winner = { discordUsername: string; pickedAt: string; prizeLabel?: string; code?: string }
type Prize = { id: string; label: string; codeId?: string }
type Raffle = { id: string; title: string; description: string; prizes: Prize[]; status: 'active' | 'ended'; endsAt?: string; entries: Entry[]; winners?: Winner[]; maxWinners?: number }
type Res = { ok: boolean; error?: string; [k: string]: unknown }

const API = '/api/admin/raffles'
const call = async (url: string, method: string, body?: unknown): Promise<Res> => {
  try {
    const r = await fetch(url, { method, headers: body === undefined ? undefined : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) })
    const d = await r.json().catch(() => ({}))
    return { ...d, ok: r.ok }
  } catch {
    return { ok: false, error: 'could not reach the server' }
  }
}
const when = (iso?: string) => (iso ? new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'no end date')

export default function RafflesRoom() {
  const { say, toast } = useShell()
  const list = usePoll<{ raffles: Raffle[] }>(API, 6000)
  const [sel, setSel] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [f, setF] = useState({ title: '', endsAt: '', winners: 1 })
  const [prizes, setPrizes] = useState<{ label: string; codeId: string }[]>([{ label: '', codeId: '' }])
  const codeList = usePoll<{ codes: RedeemCode[] }>('/api/admin/codes', 30_000)
  const codes = codeList.data?.codes ?? []
  // a code can be a prize while it still has a use to give
  const free = codes.filter((c) => !c.used)
  const codeOf = (id?: string) => codes.find((c) => c.id === id)
  const [who, setWho] = useState('')
  const raffles = list.data?.raffles ?? []
  const cur = raffles.find((r) => r.id === sel) ?? raffles.find((r) => r.status === 'active') ?? raffles[0] ?? null

  const run = async (p: Promise<Res>, okText: string) => {
    setBusy(true)
    const r = await p
    setBusy(false)
    if (!r.ok) toast(r.error ?? 'that did not work')
    else {
      if (okText) say(okText)
      list.refresh()
    }
    return r
  }
  const create = async () => {
    const made = prizes.flatMap((p) => { const label = p.label.trim() || codeOf(p.codeId)?.label || codeOf(p.codeId)?.rewardTitle || ''; return label ? [{ id: crypto.randomUUID(), label, ...(p.codeId ? { codeId: p.codeId } : {}) }] : [] })
    const r = await run(call(API, 'POST', { title: f.title.trim(), prizes: made, endsAt: f.endsAt ? new Date(f.endsAt).toISOString() : undefined, maxWinners: f.winners, autoEnd: false }), 'raffle is live ♡')
    if (r.ok) {
      setF({ title: '', endsAt: '', winners: 1 })
      setPrizes([{ label: '', codeId: '' }])
      setSel((r.raffle as Raffle | undefined)?.id ?? null)
    }
  }
  const draw = async (r: Raffle) => {
    const x = await run(call(`${API}/${r.id}/pick`, 'POST', {}), '')
    const w = x.winner as Winner | undefined
    if (x.ok && w) say(w.code ? `@${w.discordUsername} won ${w.code} ♡` : `@${w.discordUsername} won ♡`)
  }
  const setPrizeCode = (r: Raffle, id: string, codeId: string) =>
    run(call(`${API}/${r.id}`, 'PATCH', { prizes: r.prizes.map((p) => (p.id === id ? { ...p, codeId: codeId || undefined } : p)) }), 'prize updated')
  const copy = (t: string, ok: string) => navigator.clipboard?.writeText(t).then(() => say(ok)).catch(() => toast('could not copy'))
  const left = cur ? (cur.maxWinners ?? 1) - (cur.winners?.length ?? 0) : 0

  return (
    <>
      <Wall>
        <div className="cmr cmwallc">
          <div className="shop">
            <section>
              <span className="kick">raffles</span>
              {!list.data && <p className="none">{list.error ? "can't reach the server, retrying" : 'loading ♡'}</p>}
              {list.data && !raffles.length && <p className="none">no raffles yet. make the first one below.</p>}
              {raffles.map((r) => (
                <button key={r.id} className="srow" style={cur?.id === r.id ? { boxShadow: 'inset 0 0 0 1.5px var(--pink)' } : undefined} onClick={() => setSel(r.id)}>
                  <b>{r.title}</b>
                  <span className="act">{r.status}</span>
                  <span className="dim">{r.entries.length} in · {r.winners?.length ?? 0}/{r.maxWinners ?? 1} won</span>
                </button>
              ))}
              <span className="kick">new raffle</span>
              <div className="tedit">
                <label>title<input value={f.title} maxLength={80} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
                <label>ends<input type="datetime-local" value={f.endsAt} onChange={(e) => setF({ ...f, endsAt: e.target.value })} /></label>
                <label>winners<input type="number" min={1} max={20} value={f.winners} onChange={(e) => setF({ ...f, winners: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })} /></label>
              </div>
              <span className="kick">prizes · a code makes the prize arrive by itself</span>
              {prizes.map((p, i) => (
                <div key={i} className="srow">
                  <input className="cl" value={p.label} maxLength={80} placeholder={codeOf(p.codeId)?.label || codeOf(p.codeId)?.rewardTitle || 'a custom photo set'} onChange={(e) => setPrizes(prizes.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                  <select aria-label="code for this prize" value={p.codeId} onChange={(e) => setPrizes(prizes.map((x, j) => (j === i ? { ...x, codeId: e.target.value } : x)))}>
                    <option value="">no code</option>
                    {free.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.rewardType}{c.label ? ' · ' + c.label : ''}</option>)}
                  </select>
                  {prizes.length > 1 && <button className="open" onClick={() => setPrizes(prizes.filter((_, j) => j !== i))}>×</button>}
                </div>
              ))}
              <div className="acts"><button className="add" onClick={() => setPrizes([...prizes, { label: '', codeId: '' }])}>+ prize</button>{!free.length && codeList.data && <small className="dim">no free codes: make one in rewards</small>}</div>
              <div className="acts"><Save dirty={!!f.title.trim()} busy={busy} onClick={create} /></div>
            </section>
            <section>
              {cur ? (
                <>
                  <span className="kick">{cur.title} · {cur.status} · {when(cur.endsAt)}</span>
                  <div className="acts">
                    {cur.status === 'active' && <button className="savebtn" disabled={busy || !cur.entries.length || left <= 0} onClick={() => draw(cur)}>{left > 0 ? `draw winner (${left} left)` : 'all drawn'}</button>}
                    {cur.status === 'active' && <button className="add" disabled={busy} onClick={() => window.confirm('end this raffle? entries close') && run(call(`${API}/${cur.id}`, 'PATCH', { status: 'ended' }), 'raffle ended')}>end</button>}
                    <button className="add" disabled={busy} onClick={() => run(call(`${API}/${cur.id}/duplicate`, 'POST'), 'duplicated ♡')}>duplicate</button>
                    <button className="add" disabled={busy} onClick={() => window.confirm(`delete "${cur.title}" for good?`) && run(call(`${API}/${cur.id}`, 'DELETE'), 'deleted').then(() => setSel(null))}>delete</button>
                  </div>
                  <span className="kick">prizes</span>
                  {cur.prizes.map((p) => (
                    <div key={p.id} className="srow">
                      <b>{p.label}</b>
                      {cur.status === 'active'
                        ? <select aria-label={`code for ${p.label}`} value={p.codeId ?? ''} disabled={busy} onChange={(e) => setPrizeCode(cur, p.id, e.target.value)}>
                            <option value="">no code</option>
                            {codes.filter((c) => !c.used || c.id === p.codeId).map((c) => <option key={c.id} value={c.id}>{c.code} · {c.rewardType}</option>)}
                          </select>
                        : <span className="dim">{codeOf(p.codeId)?.code ?? 'no code'}</span>}
                    </div>
                  ))}
                  {cur.winners?.map((w) => (
                    <div key={w.discordUsername} className="srow">
                      <b>@{w.discordUsername}</b><span className="act">winner</span><span className="dim">{w.prizeLabel ?? ''}</span>
                      {w.code && <button className="open" onClick={() => copy(w.code!, `copied ${w.code}`)}>{w.code}</button>}
                      {w.code && <button className="open" onClick={() => copy(`hey @${w.discordUsername}, you won "${w.prizeLabel ?? cur.title}" ♡ your code is ${w.code}, redeem it at reokiy.com/redeem`, 'message copied, paste it in their dm')}>copy dm</button>}
                    </div>
                  ))}
                  <span className="kick">participants · {cur.entries.length}</span>
                  {cur.status === 'active' && (
                    <div className="srow">
                      <input className="cl" value={who} placeholder="add someone by discord name" onChange={(e) => setWho(e.target.value)} />
                      <button className="open" disabled={!who.trim() || busy} onClick={() => run(call(`${API}/${cur.id}/participants`, 'POST', { discordUsername: who.trim() }), 'added').then(() => setWho(''))}>add</button>
                    </div>
                  )}
                  {cur.entries.slice().reverse().slice(0, 200).map((e) => (
                    <div key={e.discordUsername} className="srow">
                      <b>@{e.discordUsername}</b>
                      <span className="dim">{when(e.enteredAt)}</span>
                      <button className="open" disabled={busy} onClick={() => window.confirm(`remove @${e.discordUsername}?`) && run(call(`${API}/${cur.id}/participants`, 'DELETE', { discordUsername: e.discordUsername }), 'removed')}>remove</button>
                    </div>
                  ))}
                </>
              ) : <p className="none">pick a raffle.</p>}
            </section>
          </div>
        </div>
      </Wall>
      <Mods>
        <div className="cmr cmmodsc">
          <div className="mod">
            <span className="kick"><span>raffles</span></span>
            <p className="empty">a draw picks one entrant at random, never someone who already won or is banned. the public section shows the soonest-ending active raffle and the last winners.</p>
          </div>
        </div>
      </Mods>
    </>
  )
}
