'use client'
// The collabs room: the people on the string board of the public site. Add, edit, delete and reorder them (the order is the board order:
// the first 24 are pinned around her photo, the rest only show in the index and the phone list). One save writes the whole list through
// /api/admin/collabs; the public site reads it back through /api/collabs and falls back to its sample names when nothing is saved.
import { useCallback, useEffect, useRef, useState } from 'react'
import { Wall, Mods, useShell } from '../ui/Shell'
import { Num } from '../commissions/ui/bits'
import { call } from '../ui/api'
import '../commissions/commissions.css'
import '../rooms.css'
import './collabs.css'

type Kind = 'photo shoot' | 'video'
type Item = { id: string; name: string; handle: string; kind: Kind; avatar: string; links: { label: string; href: string }[]; times: number; since: number; note: string; hat?: string }

const API = '/api/admin/collabs'
const BOARD = 24
const KINDS: Kind[] = ['photo shoot', 'video']
const blank = (): Item => ({ id: crypto.randomUUID().slice(0, 12), name: '', handle: '@', kind: 'photo shoot', avatar: '', links: [], times: 1, since: new Date().getFullYear(), note: '' })
const same = (a: Item[], b: Item[]) => JSON.stringify(a) === JSON.stringify(b)

/** shrink a picked image to a 320px webp before uploading: avatars are tiny on the board, and it keeps the inline fallback small */
async function shrink(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file)
    const k = Math.min(1, 320 / Math.max(bmp.width, bmp.height))
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(bmp.width * k))
    c.height = Math.max(1, Math.round(bmp.height * k))
    c.getContext('2d')?.drawImage(bmp, 0, 0, c.width, c.height)
    const b = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/webp', 0.86))
    return b ?? file
  } catch {
    return file
  }
}

export default function CollabsRoom() {
  const { say, toast } = useShell()
  const [list, setList] = useState<Item[] | null>(null)
  const [base, setBase] = useState<Item[]>([])
  const [saved, setSaved] = useState(true)
  const [err, setErr] = useState('')
  const [sel, setSel] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const file = useRef<HTMLInputElement>(null)

  const load = useCallback(async () => {
    try {
      const r = await fetch(API, { cache: 'no-store' })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) { setErr(r.status === 403 ? 'you are not allowed to edit collabs' : 'could not load, retrying is safe'); return }
      setList(d.collabs); setBase(d.collabs); setSaved(!!d.saved); setErr('')
    } catch { setErr('could not reach the server') }
  }, [])
  useEffect(() => { load() }, [load])

  const items = list ?? []
  const dirty = !!list && !same(list, base)
  const cur = items.find((x) => x.id === sel) ?? items[0] ?? null
  const patch = (id: string, p: Partial<Item>) => setList((l) => l && l.map((x) => (x.id === id ? { ...x, ...p } : x)))
  const move = (id: string, d: -1 | 1) => setList((l) => {
    if (!l) return l
    const i = l.findIndex((x) => x.id === id), j = i + d
    if (i < 0 || j < 0 || j >= l.length) return l
    const n = l.slice();[n[i], n[j]] = [n[j], n[i]]
    return n
  })
  const add = () => { const b = blank(); setList((l) => [...(l ?? []), b]); setSel(b.id) }
  const del = (x: Item) => {
    if (!window.confirm(`remove ${x.name || 'this person'} from the board?`)) return
    setList((l) => l && l.filter((y) => y.id !== x.id)); setSel(null)
  }
  const save = async () => {
    if (!list) return
    setBusy(true)
    const r = await call(API, 'PUT', { collabs: list.map((x) => ({ ...x, hat: x.hat || undefined })) })
    setBusy(false)
    if (!r.ok) { toast(r.error ?? 'that did not work'); return }
    const next = r.collabs as Item[]
    setList(next); setBase(next); setSaved(true)
    say('board saved ♡')
  }
  const pick = async (f: File | undefined) => {
    if (!f || !cur) return
    setBusy(true)
    try {
      const fd = new FormData()
      fd.append('file', await shrink(f), 'avatar.webp')
      const r = await fetch('/api/admin/upload', { method: 'POST', body: fd })
      const d = await r.json().catch(() => ({}))
      if (r.ok && d.url) patch(cur.id, { avatar: d.url })
      else toast(d.error ?? 'upload failed')
    } catch { toast('upload failed') }
    setBusy(false)
    if (file.current) file.current.value = ''
  }

  return (
    <>
      <Wall>
        <div className="cmr rm cmwallc">
          <div className="shop">
            <section>
              <span className="kick">the board · {items.length}</span>
              {!list && <p className="none">{err || 'loading ♡'}</p>}
              {list && !saved && !dirty && <p className="none">nothing saved yet: the site shows these sample names. edit them and save to take over.</p>}
              <div className="cbx-list">
                {items.map((x, i) => (
                  <div key={x.id} className={'srow cbx-row' + (cur?.id === x.id ? ' on' : '') + (i >= BOARD ? ' off' : '')}>
                    <button className="cbx-pick" onClick={() => setSel(x.id)}>
                      {x.avatar ? <img className="pfp" alt="" src={x.avatar} /> : <span className="pfp ph">{(x.name || '?').slice(0, 1)}</span>}
                      <b>{x.name || 'new person'}</b>
                      <span className="dim">{x.handle} · {x.kind}{i >= BOARD ? ' · index only' : ''}</span>
                    </button>
                    <button className="open" aria-label={`move ${x.name} up`} disabled={i === 0} onClick={() => move(x.id, -1)}>↑</button>
                    <button className="open" aria-label={`move ${x.name} down`} disabled={i === items.length - 1} onClick={() => move(x.id, 1)}>↓</button>
                  </div>
                ))}
              </div>
              <div className="acts"><button className="add" disabled={!list || items.length >= 200} onClick={add}>+ add someone</button></div>
            </section>
            <section>
              {cur ? (
                <>
                  <span className="kick">{cur.name || 'new person'}</span>
                  <div className="tedit cbx-ed">
                    <label>name<input value={cur.name} maxLength={40} onChange={(e) => patch(cur.id, { name: e.target.value })} /></label>
                    <label>handle<input value={cur.handle} maxLength={40} onChange={(e) => patch(cur.id, { handle: e.target.value })} /></label>
                    <label>kind
                      <select value={cur.kind} onChange={(e) => patch(cur.id, { kind: e.target.value as Kind })}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select>
                    </label>
                    <label>collabs together<Num int value={cur.times} min={0} max={999} onChange={(n) => patch(cur.id, { times: n })} /></label>
                    <label>since (year)<Num int value={cur.since} min={2000} max={2100} onChange={(n) => patch(cur.id, { since: n })} /></label>
                    <label className="wide">sticky note<input value={cur.note} maxLength={160} placeholder="her handwritten one-liner" onChange={(e) => patch(cur.id, { note: e.target.value })} /></label>
                  </div>
                  <span className="kick">avatar</span>
                  <div className="cbx-av">
                    {cur.avatar ? <img className="pfp" alt="" src={cur.avatar} /> : <span className="pfp ph">?</span>}
                    <input aria-label="avatar address" value={cur.avatar.startsWith('data:') ? '(uploaded image)' : cur.avatar} readOnly={cur.avatar.startsWith('data:')} placeholder="https://… or /images/…" maxLength={400} onChange={(e) => patch(cur.id, { avatar: e.target.value })} />
                    <input ref={file} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" hidden onChange={(e) => pick(e.target.files?.[0])} />
                    <button className="add" disabled={busy} onClick={() => file.current?.click()}>upload</button>
                  </div>
                  <span className="kick">links · {cur.links.length}/8</span>
                  {cur.links.map((l, i) => (
                    <div key={i} className="srow cbx-link">
                      <input aria-label="link name" value={l.label} maxLength={24} placeholder="x" onChange={(e) => patch(cur.id, { links: cur.links.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)) })} />
                      <input aria-label="link address" className="cl" value={l.href} maxLength={300} placeholder="https://…" onChange={(e) => patch(cur.id, { links: cur.links.map((y, j) => (j === i ? { ...y, href: e.target.value } : y)) })} />
                      <button className="open" aria-label="remove link" onClick={() => patch(cur.id, { links: cur.links.filter((_, j) => j !== i) })}>×</button>
                    </div>
                  ))}
                  <div className="acts"><button className="add" disabled={cur.links.length >= 8} onClick={() => patch(cur.id, { links: [...cur.links, { label: '', href: 'https://' }] })}>+ link</button></div>
                  <span className="kick">hat (reserved)</span>
                  <div className="tedit cbx-ed">
                    <label>hat id<input value={cur.hat ?? ''} maxLength={40} placeholder="empty for now" onChange={(e) => patch(cur.id, { hat: e.target.value.replace(/[^a-zA-Z0-9_-]/g, '') })} /></label>
                  </div>
                  <span className="hint">nothing uses this yet: it is kept for the 3D detective hat she will put on people.</span>
                  <div className="acts"><button className="add" onClick={() => del(cur)}>remove from the board</button></div>
                </>
              ) : <p className="none">{list ? 'no one on the board. add someone.' : ''}</p>}
            </section>
          </div>
        </div>
      </Wall>
      <Mods>
        <div className="cmr rm rmmods">
          <div className="mod">
            <span className="kick"><span>save</span><span>{dirty ? 'unsaved changes' : saved ? 'live' : 'sample'}</span></span>
            <div className="acts">
              <button className={'savebtn' + (dirty ? ' on' : '')} disabled={!dirty || busy} onClick={save}>{dirty ? 'save board' : 'saved'}</button>
              {dirty && <button className="add" disabled={busy} onClick={() => { setList(base); setSel(null) }}>discard</button>}
            </div>
            <span className="hint">the public site picks changes up within a minute.</span>
          </div>
          <div className="mod">
            <span className="kick"><span>on the board</span><span>{Math.min(items.length, BOARD)}/{BOARD}</span></span>
            <p className="empty">the board pins exactly {BOARD} people around her photo, in this order. fewer leaves empty spots hidden, more only shows in the index and the phone list.</p>
          </div>
        </div>
      </Mods>
    </>
  )
}
