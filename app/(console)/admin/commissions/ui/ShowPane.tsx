'use client'
// Past work and reviews on the shop page. Nothing here is public until its «show it» is ticked; with nothing ticked the shop hides the whole section.
import { useState } from 'react'
import { COLLAB_MODELS, showcaseOf } from '@/app/lib/commissions/showcase'
import type { Collab, Review } from '@/app/lib/commissions/types'
import { API, call, type ShopConfig } from './lib'
import { useDraft } from './useDraft'
import { Num, Save } from './bits'

/** at most 900 px on its long side, webp: these are thumbnails on the page */
async function shrink(f: File): Promise<Blob> {
  const img = await createImageBitmap(f)
  const k = Math.min(1, 900 / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), 'image/webp', 0.82))
}
const State = ({ on }: { on: boolean }) => <span className="dim">{on ? 'on the shop' : 'hidden'}</span>

export default function ShowPane({ cfg, saved, toast }: { cfg: ShopConfig; saved: (t: string) => void; toast: (t: string) => void }) {
  const src = showcaseOf(cfg)
  const [cols, setCols, colsDirty] = useDraft<Collab[]>(src.collabs)
  const [revs, setRevs, revsDirty] = useDraft<Review[]>(src.reviews)
  const [open, setOpen] = useState('')
  const [busy, setBusy] = useState(false)
  const col = (i: number, p: Partial<Collab>) => setCols((l) => l.map((x, k) => (k === i ? { ...x, ...p } : x)))
  const rev = (i: number, p: Partial<Review>) => setRevs((l) => l.map((x, k) => (k === i ? { ...x, ...p } : x)))
  const save = async (body: Record<string, unknown>, text: string) => {
    setBusy(true)
    const r = await call(`${API}/config`, 'PATCH', body)
    setBusy(false)
    if (!r.ok) toast(r.error ?? 'that did not save')
    else {
      // what the server kept (trimmed, in its own order) is the new starting point
      const kept = showcaseOf(r.config as ShopConfig)
      if (body.collabs) setCols(kept.collabs)
      else setRevs(kept.reviews)
      saved(text)
    }
  }
  const add = async (i: number, files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    try {
      for (const f of [...files].slice(0, 3 - cols[i].photos.length)) {
        const fd = new FormData()
        fd.append('file', await shrink(f), 'collab.webp')
        const r = await fetch('/api/admin/upload', { method: 'POST', body: fd })
        const d = await r.json().catch(() => ({}))
        if (!r.ok || !d.url) { toast(d.error ?? 'upload failed'); break }
        setCols((l) => l.map((x, k) => (k === i ? { ...x, photos: [...x.photos, d.url as string] } : x)))
      }
    } catch { toast('that picture could not be read') }
    setBusy(false)
  }
  const types = cfg.types.map((t) => t.name)

  return (
    <div className="shop">
      <section>
        <span className="kick">past work</span>
        {!cols.length && <p className="none">nothing here: the shop skips this part</p>}
        {cols.map((c, i) => {
          const on = open === `c${i}`
          return (
            <div key={i} className={`tcard ${on ? 'on' : ''}`}>
              <div className="srow"><b>{c.name || 'no name yet'}</b><State on={c.shown} /><button className="open" onClick={() => setOpen(on ? '' : `c${i}`)}>{on ? 'done' : 'edit →'}</button></div>
              {on && (
                <div className="tedit">
                  <label>name<input value={c.name} maxLength={60} onChange={(e) => col(i, { name: e.target.value })} /></label>
                  <label>made for<input value={c.for} maxLength={60} placeholder="@their name" onChange={(e) => col(i, { for: e.target.value })} /></label>
                  <label>what it was<input value={c.kind} maxLength={40} placeholder="custom avatar" onChange={(e) => col(i, { kind: e.target.value })} /></label>
                  <label>days it took (0 hides it)<Num value={c.days} min={0} max={365} int onChange={(n) => col(i, { days: n })} /></label>
                  <label className="wide">a few words<textarea value={c.about} rows={3} maxLength={400} onChange={(e) => col(i, { about: e.target.value })} /></label>
                  <label>3d model<select value={c.model} onChange={(e) => col(i, { model: e.target.value })}><option value="">none, only photos</option>{COLLAB_MODELS.map((m) => <option key={m}>{m}</option>)}</select></label>
                  <div className="wide shots">
                    {c.photos.map((p, k) => <button key={p.slice(-40) + k} style={{ backgroundImage: `url(${p})` }} aria-label={`remove photo ${k + 1}`} title="remove" onClick={() => col(i, { photos: c.photos.filter((_, n) => n !== k) })}>×</button>)}
                    {c.photos.length < 3 && <label className="add">{busy ? 'one moment…' : '+ photo'}<input type="file" accept="image/*" multiple hidden disabled={busy} onChange={(e) => { void add(i, e.target.files); e.target.value = '' }} /></label>}
                  </div>
                  <div className="rights"><label><input type="checkbox" checked={c.shown} onChange={(e) => col(i, { shown: e.target.checked })} /> show it on the shop</label></div>
                  <button className="open" onClick={() => { setCols(cols.filter((_, k) => k !== i)); setOpen('') }}>remove</button>
                </div>
              )}
            </div>
          )
        })}
        <div className="acts">
          <button className="add" disabled={cols.length >= 6} onClick={() => { setCols([...cols, { name: '', for: '', kind: 'custom avatar', days: 0, about: '', model: '', photos: [], shown: false }]); setOpen(`c${cols.length}`) }}>+ past work</button>
          <Save dirty={colsDirty} busy={busy} onClick={() => save({ collabs: cols }, 'past work saved ♡')} />
        </div>
      </section>
      <section>
        <span className="kick">reviews</span>
        {!revs.length && <p className="none">no reviews yet: the shop skips this part. copy here what real clients told you</p>}
        {revs.map((r, i) => {
          const on = open === `r${i}`
          return (
            <div key={i} className={`tcard ${on ? 'on' : ''}`}>
              <div className="srow"><b>{r.who || 'new review'}</b><State on={r.shown} /><button className="open" onClick={() => setOpen(on ? '' : `r${i}`)}>{on ? 'done' : 'edit →'}</button></div>
              {on && (
                <div className="tedit">
                  <label>who<input value={r.who} maxLength={40} onChange={(e) => rev(i, { who: e.target.value })} /></label>
                  <label>when<input type="date" value={r.when} onChange={(e) => rev(i, { when: e.target.value })} /></label>
                  <label>what they ordered<input value={r.what} maxLength={40} list="cm-types" onChange={(e) => rev(i, { what: e.target.value })} /></label>
                  <label>hearts<select value={r.hearts} onChange={(e) => rev(i, { hearts: Number(e.target.value) })}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{'♡'.repeat(n)}</option>)}</select></label>
                  <label className="wide">their words<textarea value={r.text} rows={3} maxLength={400} onChange={(e) => rev(i, { text: e.target.value })} /></label>
                  <div className="rights"><label><input type="checkbox" checked={r.shown} onChange={(e) => rev(i, { shown: e.target.checked })} /> show it on the shop</label></div>
                  <button className="open" onClick={() => { setRevs(revs.filter((_, k) => k !== i)); setOpen('') }}>remove</button>
                </div>
              )}
            </div>
          )
        })}
        <datalist id="cm-types">{types.map((t) => <option key={t} value={t} />)}</datalist>
        <div className="acts">
          <button className="add" disabled={revs.length >= 24} onClick={() => { setRevs([...revs, { who: '', what: types[0] ?? '', when: '', text: '', hearts: 5, shown: false }]); setOpen(`r${revs.length}`) }}>+ review</button>
          <Save dirty={revsDirty} busy={busy} onClick={() => save({ reviews: revs }, 'reviews saved ♡')} />
        </div>
      </section>
    </div>
  )
}
