'use client'
// The calendar room: private plans with the people you meet. Nobody is ever invited; there is only a secret ics feed for your own phone.
import { useMemo, useState } from 'react'
import { Wall, Mods, useShell } from '../ui/Shell'
import { usePoll } from '../ui/usePoll'
import { call } from '../ui/api'
import type { Plan } from '@/app/lib/calendar'
import type { Person } from '@/app/lib/people'
import '../commissions/commissions.css'
import '../rooms.css'

const pad = (n: number) => String(n).padStart(2, '0')
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const TIMES = ['', '10:00', '14:00', '18:00', '21:00']
const ini = (n: string) => n.slice(0, 2)

function Face({ who, big }: { who: Plan['who']; big?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element
  return who.avatar ? <img className="pfp" src={who.avatar} alt="" style={big ? { width: 40, height: 40 } : undefined} /> : <span className="pfp">{ini(who.name)}</span>
}

export default function CalendarRoom() {
  const { say, toast } = useShell()
  const data = usePoll<{ plans: Plan[]; token: string }>('/api/admin/calendar', 20_000)
  const people = usePoll<{ people: Person[] }>('/api/admin/accounts', 60_000)
  const today = iso(new Date())
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const [day, setDay] = useState(today)
  const [who, setWho] = useState<Plan['who'] | null>(null)
  const [manual, setManual] = useState('')
  const [time, setTime] = useState('')
  const [what, setWhat] = useState('')
  const [busy, setBusy] = useState(false)

  const plans = data.data?.plans ?? []
  const byDay = useMemo(() => { const m = new Map<string, Plan[]>(); for (const p of plans) m.set(p.date, [...(m.get(p.date) ?? []), p]); return m }, [plans])
  const cells = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1)
    const lead = (first.getDay() + 6) % 7 // monday first
    return Array.from({ length: 42 }, (_, i) => { const d = new Date(first.getFullYear(), first.getMonth(), 1 - lead + i); return { d, key: iso(d), out: d.getMonth() !== month.getMonth() } })
  }, [month])
  const monthKey = `${month.getFullYear()}-${pad(month.getMonth() + 1)}`
  const inMonth = plans.filter((p) => p.date.startsWith(monthKey))
  const dayPlans = byDay.get(day) ?? []
  const upcoming = plans.filter((p) => p.date >= today).slice(0, 4)
  const suggest = (people.data?.people ?? []).slice(0, 6)
  const feed = data.data ? `${typeof window === 'undefined' ? '' : window.location.host}/api/admin/calendar/feed?t=${data.data.token}` : ''

  const pick = who ?? (manual.trim() ? { name: manual.trim(), avatar: null } : null)
  const add = async () => {
    if (!pick) return toast('who are you meeting? ♡')
    setBusy(true)
    const r = await call('/api/admin/calendar', 'POST', { date: day, time, who: pick, what })
    setBusy(false)
    if (!r.ok) return toast(r.error ?? 'that did not work')
    say(`plan with ${pick.name} added ♡`)
    setWho(null); setManual(''); setWhat(''); setTime('')
    data.refresh()
  }
  const cancel = async (p: Plan) => {
    const r = await call('/api/admin/calendar', 'DELETE', { id: p.id })
    if (!r.ok) toast(r.error ?? 'that did not work'); else { say('plan cancelled. nobody was told, it was private'); data.refresh() }
  }
  const copy = () => navigator.clipboard?.writeText(`webcal://${feed}`).then(() => say('copied. add it as a calendar subscription on your phone')).catch(() => toast('could not copy'))
  const rotate = async () => {
    if (!window.confirm('make a new address? the old one stops working on your phone')) return
    const r = await call('/api/admin/calendar', 'POST', { action: 'rotate' })
    if (!r.ok) toast(r.error ?? 'that did not work'); else { say('new address. subscribe again on your phone'); data.refresh() }
  }
  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1))
  const dayLabel = new Date(day + 'T12:00').toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' }).toLowerCase()

  return (
    <>
      <Wall>
        <div className="cmr rm cmwallc">
          <div className="shop">
            <section style={{ gridTemplateRows: 'auto 1fr', height: '100%' }}>
              <div className="row">
                <div><span className="kick">just for you · private</span><div className="big"><em>{month.toLocaleDateString('en', { month: 'long', year: 'numeric' }).toLowerCase()}</em></div></div>
                <div className="row" style={{ marginLeft: 'auto' }}>
                  <button className="chip" onClick={() => shift(-1)} aria-label="previous month">‹</button>
                  <button className="chip" onClick={() => { setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1)); setDay(today) }}>today</button>
                  <button className="chip" onClick={() => shift(1)} aria-label="next month">›</button>
                </div>
              </div>
              <div className="mgrid">
                {['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((w) => <div key={w} className="wd">{w}</div>)}
                {cells.map((c) => {
                  const ps = byDay.get(c.key) ?? []
                  return (
                    <button key={c.key} className={'d' + (c.out ? ' out' : '') + (c.key === today ? ' today' : '') + (c.key === day ? ' sel' : '')} onClick={() => setDay(c.key)} aria-label={c.key + (ps.length ? `, ${ps.length} plans` : '')}>
                      <span>{c.d.getDate()}</span>
                      {ps[0] && <span className="t">{ps[0].time} {ps[0].who.name}</span>}
                      {ps.length > 0 && <span className="ppl">{ps.slice(0, 3).map((p) => <i key={p.id}>{ini(p.who.name)}</i>)}</span>}
                    </button>
                  )
                })}
              </div>
            </section>
            <section>
              <span className="kick">{dayLabel}</span>
              {!data.data && <p className="none">{data.error ? "can't reach the server, retrying" : 'loading ♡'}</p>}
              {data.data && !dayPlans.length && <div className="box" style={{ fontSize: 13 }}>a free day ♡ add a plan from the deck below</div>}
              {dayPlans.map((p) => (
                <div key={p.id} className="plan">
                  <Face who={p.who} big />
                  <div><b>{p.time || 'all day'} · {p.who.name}</b><br /><small className="dim">{p.what || 'no details'}</small></div>
                  <button className="chip" onClick={() => cancel(p)} aria-label={`cancel plan with ${p.who.name}`}>cancel</button>
                </div>
              ))}
              <span className="kick" style={{ marginTop: 6 }}>coming up</span>
              {!upcoming.length && <p className="none">nothing planned.</p>}
              {upcoming.map((p) => (
                <button key={p.id} className="plan" style={{ textAlign: 'left', width: '100%' }} onClick={() => { setDay(p.date); setMonth(new Date(+p.date.slice(0, 4), +p.date.slice(5, 7) - 1, 1)) }}>
                  <Face who={p.who} />
                  <div><b>{p.date.slice(5)} {p.time}</b><br /><small className="dim">{p.who.name}{p.what ? ` · ${p.what}` : ''}</small></div>
                </button>
              ))}
            </section>
          </div>
        </div>
      </Wall>
      <Mods>
        <div className="cmr rm rmmods">
          <div className="mod" style={{ gridColumn: 'span 2' }}>
            <span className="kick"><span>new plan · {dayLabel}</span></span>
            <div className="chips">
              {suggest.map((p) => <button key={p.key} className={'chip' + (who?.name === p.name ? ' on' : '')} onClick={() => { setWho({ name: p.name, avatar: p.avatar }); setManual('') }}>{p.name}</button>)}
              <label className="chip" title="someone who is not on the site"><input aria-label="someone else" placeholder="someone else…" value={manual} onChange={(e) => { setManual(e.target.value); setWho(null) }} /></label>
            </div>
            <div className="chips" style={{ marginTop: 8 }}>
              {TIMES.map((t) => <button key={t || 'all'} className={'chip' + (time === t ? ' on' : '')} onClick={() => setTime(t)}>{t || 'all day'}</button>)}
              <label className="chip" style={{ flex: 1, minWidth: 120 }}><input aria-label="what are you doing" style={{ width: '100%' }} maxLength={120} placeholder="what are you doing?" value={what} onChange={(e) => setWhat(e.target.value)} /></label>
              <button className="pbtn" disabled={busy || !pick} onClick={add}>add</button>
            </div>
          </div>
          <div className="mod">
            <span className="kick"><span>on your phone</span></span>
            <button className="lcd" style={{ display: 'block', width: '100%', textAlign: 'left', fontSize: 11, overflowWrap: 'anywhere' }} onClick={copy} disabled={!feed}>WEBCAL://…/FEED?T=…<br />tap to copy · google · apple</button>
            <div className="acts"><button className="add" onClick={rotate} disabled={!feed}>new address</button></div>
            <span className="hint">anyone with the address can read your plans, so keep it to yourself.</span>
          </div>
          <div className="mod">
            <span className="kick"><span>this month</span><span>{inMonth.length} plans</span></span>
            <div className="chips">{inMonth.slice(0, 12).map((p) => <Face key={p.id} who={p.who} />)}{!inMonth.length && <small className="dim">nothing yet</small>}</div>
          </div>
        </div>
      </Mods>
    </>
  )
}
