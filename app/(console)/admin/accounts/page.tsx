'use client'
// The accounts room: everyone who entered a raffle or ordered a commission, a card with their numbers, a private note,
// a notification (clients only: it goes on their latest order as a web event, a push and a DM line) and the raffle bans.
import { useMemo, useState } from 'react'
import { Wall, Mods, useShell } from '../ui/Shell'
import { usePoll } from '../ui/usePoll'
import { call, when } from '../ui/api'
import type { Person } from '@/app/lib/people'
import '../commissions/commissions.css'
import '../rooms.css'

type Filter = 'all' | 'new' | 'clients' | 'won' | 'banned'
const FILTERS: Filter[] = ['all', 'new', 'clients', 'won', 'banned']
const DAY = 86_400_000
const BL = '/api/admin/raffles/blacklist'

function Face({ p }: { p: Person }) {
  const [bad, setBad] = useState(false)
  // a picture that does not load (an expired or fake url) falls back to the initials instead of a broken icon
  // eslint-disable-next-line @next/next/no-img-element
  return p.avatar && !bad ? <img className="pfp" src={p.avatar} alt="" onError={() => setBad(true)} /> : <span className="pfp ph">{p.name.slice(0, 2)}</span>
}

export default function AccountsRoom() {
  const { say, toast } = useShell()
  const list = usePoll<{ people: Person[] }>('/api/admin/accounts', 15_000)
  const bl = usePoll<{ blacklist: { username: string; reason?: string; addedAt: string }[] }>(BL, 15_000)
  const [filter, setFilter] = useState<Filter>('all')
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const [note, setNote] = useState<{ key: string; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const all = list.data?.people ?? []
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const now = Date.now()
    return all.filter((p) =>
      (!needle || p.name.toLowerCase().includes(needle)) &&
      (filter === 'all' || (filter === 'new' && p.firstSeen > now - 7 * DAY) || (filter === 'clients' && p.commissions > 0) || (filter === 'won' && p.won > 0) || (filter === 'banned' && !!p.banned)))
  }, [all, q, filter])
  const cur = all.find((p) => p.key === sel) ?? null
  const noteText = cur ? (note?.key === cur.key ? note.text : cur.note) : ''
  const newWeek = all.filter((p) => p.firstSeen > Date.now() - 7 * DAY).length

  const run = async (p: ReturnType<typeof call>, okText: string) => {
    setBusy(true)
    const r = await p
    setBusy(false)
    if (!r.ok) toast(r.error ?? 'that did not work')
    else { say(okText); list.refresh(); bl.refresh() }
    return r
  }
  const saveNote = () => cur && run(call('/api/admin/accounts', 'POST', { action: 'note', key: cur.key, text: noteText }), 'note saved. only you see it ♡').then(() => setNote(null))
  const notify = () => cur && run(call('/api/admin/accounts', 'POST', { action: 'notify', clientId: cur.clientId, text: msg }), `told ${cur.name} ♡`).then((r) => r.ok && setMsg(''))
  const raffleBan = (p: Person) => run(p.banned === 'raffles' || p.banned === 'both' ? call(BL, 'DELETE', { username: p.name }) : call(BL, 'POST', { username: p.name, reason: 'banned from the accounts room' }), p.banned === 'raffles' || p.banned === 'both' ? `${p.name} can enter raffles again` : `${p.name} is out of raffles. they will notice`)

  return (
    <>
      <Wall>
        <div className="cmr rm cmwallc">
          <div className="shop">
            <section>
              <span className="kick">everyone who entered a raffle or ordered</span>
              <div className="big"><em>{all.length}</em> {all.length === 1 ? 'person' : 'people'}</div>
              <div className="chips">
                {FILTERS.map((f) => <button key={f} className={'chip' + (filter === f ? ' on' : '')} onClick={() => setFilter(f)}>{f}</button>)}
                <label className="chip"><span aria-hidden="true">⌕</span><input aria-label="search accounts" value={q} placeholder="search…" onChange={(e) => setQ(e.target.value)} /></label>
              </div>
              {!list.data && <p className="none">{list.error ? "can't reach the server, retrying" : 'loading ♡'}</p>}
              {list.data && !shown.length && <p className="none">{all.length ? 'nobody matches that. try another name ♡' : 'nobody yet. people show up here after they enter a raffle or order.'}</p>}
              <div className="pwall">
                {shown.slice(0, 300).map((p) => (
                  <button key={p.key} className={(cur?.key === p.key ? 'sel ' : '') + (p.banned ? 'banned' : '')} onClick={() => setSel(p.key)} aria-label={p.name}>
                    <Face p={p} /><span>{p.name}</span>
                  </button>
                ))}
              </div>
            </section>
            <section>
              {cur ? (
                <div className="acct box">
                  <div className="who">
                    <Face p={cur} />
                    <div><div className="g" style={{ fontSize: 26 }}>@{cur.name}</div><small className="dim">first seen {when(cur.firstSeen)}</small></div>
                    {cur.banned && <span className="chip bad" style={{ marginLeft: 'auto' }}>banned · {cur.banned}</span>}
                  </div>
                  <div className="stats4">
                    <div><div className="g">{cur.raffles}</div><small className="dim">raffles</small></div>
                    <div><div className="g pk">{cur.won}</div><small className="dim">won</small></div>
                    <div><div className="g">{cur.commissions}</div><small className="dim">commissions</small></div>
                    <div><div className="g" style={{ fontSize: 14, lineHeight: '30px' }}>{cur.lastSeen ? when(cur.lastSeen) : 'never'}</div><small className="dim">last seen</small></div>
                  </div>
                  <div className="acts">
                    <button className="add" disabled={busy} onClick={() => raffleBan(cur)}>{cur.banned === 'raffles' || cur.banned === 'both' ? 'let back into raffles' : 'ban from raffles'}</button>
                    {cur.commissions > 0 && <a className="add" href="/admin/commissions">their orders</a>}
                  </div>
                  <label className="tedit one" style={{ padding: 0, background: 'none' }}>
                    <span>private note, only you see it</span>
                    <textarea rows={3} maxLength={500} value={noteText} placeholder="always pays on time, loves pastel stuff…" onChange={(e) => setNote({ key: cur.key, text: e.target.value })} />
                  </label>
                  <div className="acts"><button className={'savebtn' + (noteText !== cur.note ? ' on' : '')} disabled={busy || noteText === cur.note} onClick={saveNote}>{noteText !== cur.note ? 'save note' : 'saved'}</button></div>
                </div>
              ) : <p className="none">pick someone from the wall.</p>}
            </section>
          </div>
        </div>
      </Wall>
      <Mods>
        <div className="cmr rm rmmods">
          <div className="mod">
            <span className="kick"><span>send a notification</span><span>{cur ? `to @${cur.name}` : 'pick someone'}</span></span>
            <textarea aria-label="notification message" maxLength={500} value={msg} disabled={!cur?.clientId} placeholder={cur && !cur.clientId ? 'only clients can be notified' : 'your sketch is ready! check the commission page ♡'} onChange={(e) => setMsg(e.target.value)} />
            <div className="acts"><button className="pbtn" disabled={busy || !cur?.clientId || !msg.trim()} onClick={notify}>send</button></div>
            <span className="hint">it lands on their latest order page, as a push on their devices and as a DM line for the bot. raffle-only people have no way to be reached yet.</span>
          </div>
          <div className="mod">
            <span className="kick"><span>raffle bans</span><span>{bl.data?.blacklist.length ?? 0}</span></span>
            <div className="loglist">
              {bl.data?.blacklist.map((b) => (
                <div key={b.username}><span className="x">@{b.username}</span><span className="t">{when(b.addedAt)}</span><button className="chip" disabled={busy} onClick={() => run(call(BL, 'DELETE', { username: b.username }), `${b.username} is back in`)}>lift</button></div>
              ))}
              {!bl.data?.blacklist.length && <p className="none">nobody is banned.</p>}
            </div>
          </div>
          <div className="mod">
            <span className="kick"><span>new this week</span><span>{newWeek}</span></span>
            <div className="lcd"><b>+{newWeek}</b>FIRST SEEN IN<br />THE LAST 7 DAYS</div>
          </div>
        </div>
      </Mods>
    </>
  )
}
