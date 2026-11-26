'use client'
// The crew & alerts room: who can open the console and with what rights, the site switches (maintenance, redeem, raffles, statistics)
// and the activity log. Uses the existing /api/admin/users, /settings and /audit routes, which keep the real permission checks:
// what this page hides for people without the rights is only a courtesy, the server answers 403 either way.
import { useEffect, useState } from 'react'
import { Wall, Mods, useShell } from '../ui/Shell'
import { usePoll } from '../ui/usePoll'
import { useMe } from '../ui/useMe'
import { call, ago } from '../ui/api'
import type { SafeUser, Permission } from '@/app/lib/users'
import type { SiteSettings } from '@/app/lib/settings'
import type { AuditEntry } from '@/app/lib/audit'
import '../commissions/commissions.css'
import '../rooms.css'

const PERMS: { id: Permission; hint: string }[] = [
  { id: 'admin', hint: 'the whole console except the crew' },
  { id: 'commissions', hint: 'only the commissions room' },
  { id: 'owner', hint: 'everything, including the crew' },
]
const SWITCHES: { key: keyof SiteSettings; label: string }[] = [
  { key: 'maintenanceMode', label: 'show the "back soon" page' },
  { key: 'redeemEnabled', label: 'codes can be redeemed' },
  { key: 'rafflesEnabled', label: 'raffles take entries' },
  { key: 'trackingEnabled', label: 'count visits (statistics)' },
]

const slug = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9_.-]+/g, '').slice(0, 24)
const who = (u: SafeUser) => u.isRoot ? 'everything · root' : u.pendingSetup ? 'setting up · one-time password sent' : u.suspended ? 'suspended' : u.lastActive ? `active ${ago(Date.parse(u.lastActive))}` : 'never signed in'

export default function CrewRoom() {
  const { say, toast } = useShell()
  const me = useMe()
  const users = usePoll<{ users: SafeUser[] }>('/api/admin/users', 15_000)
  const settings = usePoll<{ settings: SiteSettings }>('/api/admin/settings', 15_000)
  const audit = usePoll<{ entries: AuditEntry[] }>('/api/admin/audit?limit=40', 20_000)
  const [name, setName] = useState('')
  const [perms, setPerms] = useState<Permission[]>(['admin'])
  const [otp, setOtp] = useState<{ for: string; code: string } | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const s = settings.data?.settings
  const crew = users.data?.users ?? []
  useEffect(() => { if (s && msg === null) setMsg(s.maintenanceMessage) }, [s, msg])

  const act = async (p: Promise<{ ok: boolean; error?: string; [k: string]: unknown }>, okText: string, then?: (r: Record<string, unknown>) => void) => {
    setBusy(true)
    const r = await p
    setBusy(false)
    if (!r.ok) return toast(r.error ?? 'that did not work')
    if (okText) say(okText)
    then?.(r)
    users.refresh(); settings.refresh(); audit.refresh()
  }
  const flip = (key: keyof SiteSettings) => s && act(call('/api/admin/settings', 'PATCH', { [key]: !s[key] }), key === 'maintenanceMode' ? (s.maintenanceMode ? 'the site is back ♡' : 'maintenance on. visitors see "back soon"') : '')
  const saveMsg = () => act(call('/api/admin/settings', 'PATCH', { maintenanceMessage: msg ?? '' }), 'message saved')
  const togglePerm = (u: SafeUser, p: Permission) => act(call(`/api/admin/users/${u.id}`, 'PATCH', { permissions: u.permissions.includes(p) ? u.permissions.filter((x) => x !== p) : [...u.permissions, p] }), `${u.name} now has ${u.permissions.includes(p) ? 'less' : 'more'} access`)
  const invite = () => act(call('/api/admin/users', 'POST', { username: slug(name), name: name.trim(), permissions: perms }), `${name.trim()} invited ♡`, (r) => { setOtp({ for: name.trim(), code: String(r.otp ?? '') }); setName('') })
  const reset = (u: SafeUser) => window.confirm(`give ${u.name} a new one-time password? their current login stops working`) && act(call(`/api/admin/users/${u.id}`, 'PATCH', { action: 'resetOtp' }), '', (r) => setOtp({ for: u.name, code: String(r.otp ?? '') }))
  const suspend = (u: SafeUser) => act(call(`/api/admin/users/${u.id}`, 'PATCH', { action: u.suspended ? 'unsuspend' : 'suspend' }), u.suspended ? `${u.name} is back in` : `${u.name} can't open the console anymore`)
  const remove = (u: SafeUser) => window.confirm(`remove ${u.name} from the crew for good?`) && act(call(`/api/admin/users/${u.id}`, 'DELETE'), `${u.name} was removed`)

  return (
    <>
      <Wall>
        <div className="cmr rm cmwallc">
          <div className="shop">
            <section>
              <span className="kick">who can open this console</span>
              <div className="big">the <em>crew</em></div>
              {!users.data && <p className="none">{users.error ? "can't reach the server, retrying" : 'loading ♡'}</p>}
              {crew.map((u) => {
                const you = u.id === me.id
                const locked = u.isRoot && !me.isRoot
                return (
                  <div key={u.id} className="crew">
                    <span className="pfp">{u.name.slice(0, 2)}</span>
                    <div>
                      <div><b>{u.name}</b> <small className="dim">@{u.username}{you ? ' · you' : ''} · {who(u)}</small></div>
                      {!u.isRoot && (
                        <div className="chips">
                          {PERMS.map((p) => <button key={p.id} className={'chip' + (u.permissions.includes(p.id) ? ' on' : '')} title={p.hint} disabled={!me.owner || busy || (p.id === 'owner' && !me.isRoot)} onClick={() => togglePerm(u, p.id)}>{p.id}</button>)}
                        </div>
                      )}
                      {me.owner && !u.isRoot && !you && !locked && (
                        <div className="chips">
                          <button className="chip" disabled={busy} onClick={() => reset(u)}>new password</button>
                          <button className="chip" disabled={busy} onClick={() => suspend(u)}>{u.suspended ? 'let back in' : 'suspend'}</button>
                          <button className="chip bad" disabled={busy} onClick={() => remove(u)}>remove</button>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
              {me.loaded && !me.owner && <p className="none">only owners can change the crew. you can see it.</p>}
            </section>
            <section>
              <span className="kick">the site</span>
              <div className="box">
                {SWITCHES.map((sw) => (
                  <div key={sw.key} className="tgrow"><span>{sw.label}</span>
                    <button className={'tg' + (s && s[sw.key] ? ' on' : '')} aria-pressed={!!s?.[sw.key]} aria-label={sw.label} disabled={!s || !me.admin || busy} onClick={() => flip(sw.key)} />
                  </div>
                ))}
              </div>
              <label className="tedit one" style={{ padding: 0, background: 'none' }}>what visitors read in maintenance
                <input maxLength={280} value={msg ?? ''} placeholder="back soon ♡" disabled={!me.admin} onChange={(e) => setMsg(e.target.value)} />
              </label>
              <div className="acts"><button className={'savebtn' + (s && msg !== s.maintenanceMessage ? ' on' : '')} disabled={!s || busy || msg === s.maintenanceMessage} onClick={saveMsg}>{s && msg !== s.maintenanceMessage ? 'save' : 'saved'}</button></div>
              <span className="kick" style={{ marginTop: 10 }}>going live</span>
              <div className="srow"><span>the ON AIR button in the top bar tells fans. the platforms and the message are still set in the</span><a className="open" href="/admin/classic/fansly">old live room</a></div>
            </section>
          </div>
        </div>
      </Wall>
      <Mods>
        <div className="cmr rm rmmods">
          <div className="mod">
            <span className="kick"><span>add someone</span></span>
            <input aria-label="name to invite" maxLength={40} value={name} placeholder="their name…" disabled={!me.owner} onChange={(e) => setName(e.target.value)} />
            <div className="chips" style={{ marginTop: 8 }}>
              {PERMS.filter((p) => p.id !== 'owner' || me.isRoot).map((p) => <button key={p.id} className={'chip' + (perms.includes(p.id) ? ' on' : '')} disabled={!me.owner} onClick={() => setPerms(perms.includes(p.id) ? perms.filter((x) => x !== p.id) : [...perms, p.id])}>{p.id}</button>)}
            </div>
            <div className="acts"><button className="pbtn" disabled={!me.owner || busy || slug(name).length < 2} onClick={invite}>+ invite</button>{name && <small className="dim">login: {slug(name) || '…'}</small>}</div>
            {otp ? (
              <div className="otp" style={{ marginTop: 8 }}><small className="dim">one-time password for {otp.for}. shown once, send it to them privately</small><b>{otp.code}</b><div className="acts"><button className="add" onClick={() => { navigator.clipboard?.writeText(otp.code).catch(() => {}); say('copied') }}>copy</button><button className="add" onClick={() => setOtp(null)}>done</button></div></div>
            ) : <span className="hint">they get a one-time password and choose their own on first sign-in.</span>}
          </div>
          <div className="mod" style={{ gridColumn: 'span 2' }}>
            <span className="kick"><span>activity log</span><span>{audit.data?.entries.length ?? 0}</span></span>
            <div className="loglist" style={{ maxHeight: 250 }}>
              {audit.error && !audit.data && <p className="none">the log needs the admin permission.</p>}
              {audit.data?.entries.map((e) => (
                <div key={e.id}><span className="t">{ago(Date.parse(e.ts))}</span><span className="x">{e.actorUsername}: {e.action}{e.target ? ` · ${e.target}` : ''}{e.detail ? ` · ${e.detail.slice(0, 60)}` : ''}</span></div>
              ))}
            </div>
          </div>
        </div>
      </Mods>
    </>
  )
}
