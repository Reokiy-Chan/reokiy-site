'use client'
// Your own account, as a popup off the avatar menu: display name, photo, password and security keys.
// Uses the existing routes: /api/admin/me (GET, PATCH), /api/admin/upload, /api/admin/webauthn/*.
// The server enforces everything (password length, current password); what is checked here is only a courtesy.
import { useEffect, useRef, useState } from 'react'
import Modal from './Modal'
import { call } from './api'

interface Key { id: string; name: string; createdAt: string }
interface Mine { id: string; username: string; name: string; avatar?: string; isRoot?: boolean; webauthnCredentials?: Key[] }
export interface Profile { name?: string; avatar?: string }

export default function AccountModal({ onClose, onSaved, say }: { onClose: () => void; onSaved: (p: Profile) => void; say: (t: string) => void }) {
  const [me, setMe] = useState<Mine | null>(null)
  const [min, setMin] = useState(12)
  const [loadErr, setLoadErr] = useState(false)
  const [name, setName] = useState('')
  const [cur, setCur] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [keyName, setKeyName] = useState('')
  const [busy, setBusy] = useState<null | 'name' | 'photo' | 'pass' | 'key'>(null)
  const [note, setNote] = useState<{ ok: boolean; text: string; at: string } | null>(null)
  const file = useRef<HTMLInputElement>(null)

  useEffect(() => {
    fetch('/api/admin/me', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (!j?.user) return setLoadErr(true)
      setMe(j.user); setName(j.user.name); if (typeof j.minPasswordLength === 'number') setMin(j.minPasswordLength)
    }).catch(() => setLoadErr(true))
  }, [])

  const tell = (at: string, ok: boolean, text: string) => setNote({ ok, text, at })

  const saveName = async () => {
    if (!me || !name.trim()) return
    setBusy('name')
    const r = await call('/api/admin/me', 'PATCH', { name: name.trim() })
    setBusy(null)
    if (!r.ok) return tell('name', false, r.error ?? 'that did not save')
    setMe({ ...me, name: name.trim() }); onSaved({ name: name.trim(), avatar: me.avatar }); tell('name', true, 'saved'); say('your name is updated ♡')
  }

  const photo = async (f: File) => {
    if (!me) return
    setBusy('photo')
    try {
      const fd = new FormData(); fd.append('file', f)
      const up = await fetch('/api/admin/upload', { method: 'POST', body: fd })
      const d = await up.json().catch(() => ({}))
      if (!up.ok || !d.url) return tell('photo', false, String(d.error ?? 'the upload failed'))
      const r = await call('/api/admin/me', 'PATCH', { avatar: d.url })
      if (!r.ok) return tell('photo', false, r.error ?? 'that did not save')
      setMe({ ...me, avatar: d.url }); onSaved({ name: me.name, avatar: d.url }); tell('photo', true, 'new photo'); say('nice photo ♡')
    } catch { tell('photo', false, 'could not reach the server') } finally { setBusy(null) }
  }

  const needCur = !me?.isRoot
  const passOk = next.length >= min && next === again && (!needCur || cur.length > 0)
  const savePass = async () => {
    if (next.length < min) return tell('pass', false, `at least ${min} characters`)
    if (next !== again) return tell('pass', false, 'the two do not match')
    setBusy('pass')
    const r = await call('/api/admin/me', 'PATCH', { changePassword: { current: cur, next } })
    setBusy(null)
    if (!r.ok) return tell('pass', false, r.error ?? 'that did not work')
    setCur(''); setNext(''); setAgain(''); tell('pass', true, 'password changed. your other devices are signed out'); say('password changed ♡')
  }

  const addKey = async () => {
    if (!keyName.trim()) return tell('key', false, 'give the key a name first')
    setBusy('key')
    try {
      const { startRegistration } = await import('@simplewebauthn/browser')
      const o = await fetch('/api/admin/webauthn/register/options', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: keyName.trim() }) })
      if (!o.ok) throw new Error('could not start')
      const { _token, ...options } = await o.json()
      const att = await startRegistration({ optionsJSON: options })
      const v = await fetch('/api/admin/webauthn/register/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ response: att, name: keyName.trim(), _token }) })
      const d = await v.json().catch(() => ({}))
      if (!v.ok) throw new Error(d.error ?? 'that did not work')
      setMe((m) => m && { ...m, webauthnCredentials: [...(m.webauthnCredentials ?? []), d.credential] }); setKeyName(''); tell('key', true, 'key added'); say('new key on the ring ♡')
    } catch (e) {
      const m = (e as Error).message
      tell('key', false, /cancel|NotAllowed|timed out/i.test(m) ? 'cancelled. press the key when it blinks' : m.toLowerCase())
    } finally { setBusy(null) }
  }
  const dropKey = async (k: Key) => {
    if (!window.confirm(`remove the key "${k.name}"?`)) return
    const r = await call(`/api/admin/webauthn/credentials/${encodeURIComponent(k.id)}`, 'DELETE')
    if (!r.ok) return tell('key', false, r.error ?? 'that did not work')
    setMe((m) => m && { ...m, webauthnCredentials: (m.webauthnCredentials ?? []).filter((x) => x.id !== k.id) })
  }

  const msg = (at: string) => note?.at === at && <span className={note.ok ? 'okk' : 'err'} role={note.ok ? 'status' : 'alert'}>{note.text}</span>

  return (
    <Modal title="your account" onClose={onClose}>
      {!me ? <p className="none">{loadErr ? "can't load your account, try again" : 'loading ♡'}</p> : (
        <>
          <div className="accrow">
            <button type="button" className="accpfp" aria-label="change photo" disabled={busy === 'photo'} onClick={() => file.current?.click()}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {me.avatar ? <img src={me.avatar} alt="" /> : <span>{me.name.slice(0, 2)}</span>}
              <i>{busy === 'photo' ? '…' : 'change'}</i>
            </button>
            <div><b className="g" style={{ fontSize: 18 }}>{me.name}</b><small className="dim" style={{ display: 'block' }}>@{me.username}{me.isRoot ? ' · root' : ''}</small>{msg('photo')}</div>
            <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void photo(f) }} />
          </div>

          <form className="accsec" onSubmit={(e) => { e.preventDefault(); void saveName() }}>
            <label>display name<input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} autoComplete="nickname" /></label>
            <div className="acts"><button className="pbtn" type="submit" disabled={busy === 'name' || !name.trim() || name.trim() === me.name}>save name</button>{msg('name')}</div>
          </form>

          <form className="accsec" onSubmit={(e) => { e.preventDefault(); if (passOk) void savePass() }}>
            <span className="kick">change password</span>
            <input type="text" name="username" value={me.username} autoComplete="username" readOnly hidden />
            {needCur && <label>current password<input type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" /></label>}
            <label>new password<input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" aria-describedby="pwhint" /></label>
            <label>once more<input type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" /></label>
            <small id="pwhint" className="dim">at least {min} characters. changing it signs out your other devices.</small>
            <div className="acts"><button className="pbtn" type="submit" disabled={busy === 'pass' || !passOk}>change password</button>{msg('pass')}</div>
          </form>

          <div className="accsec">
            <span className="kick">security keys · {me.webauthnCredentials?.length ?? 0}</span>
            {(me.webauthnCredentials ?? []).map((k) => (
              <div key={k.id} className="srow"><b>{k.name}</b><span className="dim">{new Date(k.createdAt).toLocaleDateString()}</span><button type="button" className="open" onClick={() => void dropKey(k)}>remove</button></div>
            ))}
            {!me.webauthnCredentials?.length && <small className="dim">no keys yet. add a flipper or a usb key to sign in without a password.</small>}
            <div className="acts" style={{ flexWrap: 'wrap' }}>
              <input aria-label="name of the new key" placeholder="name it, e.g. flipper" maxLength={40} value={keyName} onChange={(e) => setKeyName(e.target.value)} style={{ flex: 1, minWidth: 140 }} />
              <button type="button" className="pbtn" disabled={busy === 'key'} onClick={() => void addKey()}>{busy === 'key' ? 'touch the key…' : 'add key'}</button>
            </div>
            {msg('key')}
          </div>
        </>
      )}
    </Modal>
  )
}
