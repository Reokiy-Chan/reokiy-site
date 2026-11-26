'use client'
// The security room: the threat map of the last 24 hours, the sign-in and security log, the attack mode lever and who can be signed out.
// Reads /api/admin/security; the lever is the same site setting the home alarm uses (/api/admin/settings).
import { useMemo, useState } from 'react'
import { Wall, Mods, useShell } from '../ui/Shell'
import { usePoll } from '../ui/usePoll'
import { call, ago } from '../ui/api'
import WorldMap from '../ui/WorldMap'
import type { ConsoleEvent } from '@/app/lib/events'
import type { ViewData, MapPoint } from '../lib/types'
import '../commissions/commissions.css'
import '../rooms.css'

type LogRow = { id: string; action: string; who: string; target: string; detail: string; ts: number }
type Sess = { id: string; name: string; username: string; isRoot: boolean; suspended: boolean; lastLogin: string | null; lastActive: string | null; keys: number }
type Sec = { attackMode: boolean; channels: { discord: boolean; bluesky: boolean; push: boolean }; threats: ConsoleEvent[]; log: LogRow[]; sessions: Sess[] }
type Filter = 'all' | 'threats' | 'logins' | 'changes'
const FILTERS: Filter[] = ['all', 'threats', 'logins', 'changes']

const line = (r: LogRow) => {
  const who = r.who || 'someone'
  switch (r.action) {
    case 'login.success': return `${who} signed in`
    case 'login.fail': return `failed sign-in as ${who}${r.detail ? ` (${r.detail})` : ''}`
    case 'login.locked': return `${who} got locked out after too many tries`
    case 'settings.update': return `${who} changed ${r.target}`
    case 'user.create': return `${who} invited ${r.target}`
    case 'user.delete': return `${who} removed ${r.target}`
    case 'user.suspend': return `${who} suspended ${r.target}`
    case 'user.unsuspend': return `${who} let ${r.target} back in`
    case 'user.resetOtp': case 'user.requirePasswordChange': return `${who} reset the password of ${r.target}`
    case 'webauthn.register': return `${who} added a security key`
    case 'webauthn.delete': return `${who} removed a security key`
    case 'account.password': return `${who} changed their password`
    default: return `${who}: ${r.action}`
  }
}
const kindOf = (a: string): Filter => (a.startsWith('login.') ? 'logins' : 'changes')
const bad = (a: string) => a === 'login.fail' || a === 'login.locked'
const threatText = (e: ConsoleEvent) => e.text.replace('{obj}', e.obj ?? 'something')

export default function SecurityRoom() {
  const { say, toast } = useShell()
  const sec = usePoll<Sec>('/api/admin/security', 10_000)
  const [filter, setFilter] = useState<Filter>('all')
  const [pin, setPin] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const d = sec.data

  const rows = useMemo(() => {
    if (!d) return []
    const th = d.threats.map((e) => ({ id: e.id, ts: e.ts, text: threatText(e), kind: 'threats' as Filter, bad: true, cc: e.cc, city: e.city }))
    const lg = d.log.map((r) => ({ id: r.id, ts: r.ts, text: line(r), kind: kindOf(r.action), bad: bad(r.action), cc: undefined, city: undefined }))
    return [...th, ...lg].filter((r) => filter === 'all' || r.kind === filter).sort((a, b) => b.ts - a.ts).slice(0, 80)
  }, [d, filter])

  const view: ViewData | null = useMemo(() => {
    if (!d) return null
    const groups = new Map<string, MapPoint>()
    for (const e of d.threats) {
      if (e.lat == null || e.lon == null) continue
      const k = `${e.cc}|${e.city}`
      const g = groups.get(k)
      if (g) g.n++
      else groups.set(k, { cc: e.cc ?? '', city: e.city ?? '', lat: e.lat, lon: e.lon, n: 1, label: threatText(e), bad: true })
    }
    return { big: d.threats.length, label: 'threats in 24 hours', kick: 'threats · last 24h', countries: [], points: [...groups.values()], say: '' }
  }, [d])

  const lever = async () => {
    if (!d || busy) return
    setBusy(true)
    const r = await call('/api/admin/settings', 'PATCH', { attackMode: !d.attackMode })
    setBusy(false)
    if (!r.ok) return toast(r.error ?? 'that did not work')
    say(d.attackMode ? 'attack mode off. back to normal limits ♡' : 'attack mode on. redeem and raffle entries are strictly limited')
    sec.refresh()
  }
  const signOut = async (s: Sess) => {
    if (!window.confirm(`sign ${s.name} out of every device?`)) return
    const r = await call(`/api/admin/users/${s.id}`, 'PATCH', { action: 'signOut' })
    if (!r.ok) toast(r.error ?? 'that did not work'); else { say(`${s.name} has to sign in again`); sec.refresh() }
  }

  const alarmCount = d ? Object.values(d.channels).filter(Boolean).length : 0
  const active = d?.threats.length ?? 0

  return (
    <>
      <Wall>
        <WorldMap view={view} viewKey="threats" live={false} />
        <div className="rm secwall">
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
            <div>
              <div className="kick">threats · last 24h</div>
              <div className="sh"><em>{d ? active : '·'}</em> {active === 1 ? 'threat' : 'threats'}</div>
              <small className="dim" style={{ display: 'block', marginTop: 8 }}>{!d ? (sec.error ? "can't reach the server, retrying" : 'tuning in ♡') : d.attackMode ? 'attack mode is on' : active ? 'spam and failed sign-ins show up here and on the map' : 'all quiet. nothing suspicious in a day ♡'}</small>
            </div>
            <div className="chips">{FILTERS.map((f) => <button key={f} className={'chip' + (filter === f ? ' on' : '')} onClick={() => setFilter(f)}>{f}</button>)}</div>
          </div>
          <div style={{ display: 'grid', gap: 8, alignContent: 'start', minHeight: 0 }}>
            <div className="kick">what happened</div>
            <div className="loglist" style={{ maxHeight: 360 }}>
              {!rows.length && <p className="none">{d ? 'nothing here.' : 'loading ♡'}</p>}
              {rows.map((r) => (
                <button key={r.id} className={(r.bad ? 'bad ' : '') + (pin === r.id ? 'sel' : '')} onClick={() => setPin(pin === r.id ? null : r.id)}>
                  <span className="t">{ago(r.ts)}</span><span className="x">{r.text}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </Wall>
      <Mods>
        <div className="cmr rm rmmods">
          <div className="mod" style={{ textAlign: 'center' }}>
            <span className="kick"><span>attack mode</span><span>{d ? (d.attackMode ? 'on' : 'off') : '·'}</span></span>
            <button className="lever" aria-pressed={!!d?.attackMode} aria-label="attack mode lever" disabled={!d || busy} onClick={lever}><i /></button>
            <small className="dim">{d?.attackMode ? 'strict limits on redeem, raffles and tracking' : 'pull it if someone is hammering the site'}</small>
          </div>
          <div className="mod">
            <span className="kick"><span>alarm channels</span><span>{alarmCount}/3 set up</span></span>
            <div className="chips">
              {d && (['discord', 'push', 'bluesky'] as const).map((c) => <span key={c} className={'chip' + (d.channels[c] ? ' on' : '')}>{c}{d.channels[c] ? '' : ' · not set up'}</span>)}
            </div>
            <span className="hint">these are the channels the live announcements use. security alerts are not sent to them yet, the threats above are only logged. big floods are stopped by vercel&apos;s firewall.</span>
          </div>
          <div className="mod">
            <span className="kick"><span>sign-ins to this console</span><span>{d?.sessions.length ?? 0}</span></span>
            <div className="loglist">
              {d?.sessions.map((s) => (
                <div key={s.id}>
                  <span className="x">{s.name}{s.isRoot ? ' · root' : ''}{s.suspended ? ' · suspended' : ''}<br /><small className="dim">{s.lastActive ? `active ${ago(Date.parse(s.lastActive))}` : s.lastLogin ? `signed in ${ago(Date.parse(s.lastLogin))}` : 'never signed in'}{s.keys ? ` · ${s.keys} key${s.keys > 1 ? 's' : ''}` : ''}</small></span>
                  <button className="chip" onClick={() => signOut(s)}>sign out</button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Mods>
    </>
  )
}
