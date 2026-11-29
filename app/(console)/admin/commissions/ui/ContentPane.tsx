'use client'
// FAQ and the two pages (terms and model license). The texts are markdown: ## headings, - lists, **bold**, [links](https://...).
// The FAQ keys are what "ask me" matches a question against.
import { useState } from 'react'
import { API, call, type ShopConfig } from './lib'
import { useDraft } from './useDraft'
import { Save } from './bits'

export default function ContentPane({ cfg, saved, toast }: { cfg: ShopConfig; saved: (t: string) => void; toast: (t: string) => void }) {
  const [faq, setFaq, faqDirty] = useDraft(cfg.faq.map((f) => ({ q: f.q, a: f.a, keys: f.keys.join(', ') })))
  const [page, setPage] = useState<'tos' | 'license' | null>(null)
  const [tos, setTos, tosDirty] = useDraft(cfg.tos)
  const [lic, setLic, licDirty] = useDraft(cfg.license)
  const [open, setOpen] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const save = async (body: Record<string, unknown>, text: string) => {
    setBusy(true)
    const r = await call(`${API}/config`, 'PATCH', body)
    setBusy(false)
    if (!r.ok) toast(r.error ?? 'that did not save')
    else saved(text)
  }
  const edit = (i: number, p: Partial<(typeof faq)[number]>) => setFaq((fs) => fs.map((f, k) => (k === i ? { ...f, ...p } : f)))
  const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length

  return (
    <div className="shop">
      <section>
        <span className="kick">faq</span>
        {faq.length === 0 && <p className="none">no questions yet</p>}
        {faq.map((f, i) => (
          <div key={i} className={`tcard ${open === i ? 'on' : ''}`}>
            <div className="srow"><b>{f.q || 'new question'}</b><button className="open" onClick={() => setOpen(open === i ? null : i)}>{open === i ? 'done' : 'edit →'}</button></div>
            {open === i && (
              <div className="tedit one">
                <label>question<input value={f.q} maxLength={200} onChange={(e) => edit(i, { q: e.target.value })} /></label>
                <label>answer<textarea value={f.a} maxLength={2000} rows={4} onChange={(e) => edit(i, { a: e.target.value })} /></label>
                <label>words that find it<input value={f.keys} placeholder="pay, paypal, price" onChange={(e) => edit(i, { keys: e.target.value })} /></label>
                <button className="open" onClick={() => { setFaq(faq.filter((_, k) => k !== i)); setOpen(null) }}>remove question</button>
              </div>
            )}
          </div>
        ))}
        <div className="acts">
          <button className="add" onClick={() => { setFaq([...faq, { q: '', a: '', keys: '' }]); setOpen(faq.length) }} disabled={faq.length >= 40}>+ question</button>
          <Save dirty={faqDirty} busy={busy} onClick={() => save({ faq: faq.map((f) => ({ q: f.q, a: f.a, keys: f.keys.split(',').map((k) => k.trim().toLowerCase()).filter(Boolean) })) }, 'faq saved ♡')} />
        </div>
      </section>
      <section>
        <span className="kick">pages</span>
        <div className="srow"><b>terms</b><span className="dim">{tos.trim() ? `${words(tos)} words` : 'not written yet'}</span><button className="open" onClick={() => setPage(page === 'tos' ? null : 'tos')}>{page === 'tos' ? 'done' : tos.trim() ? 'edit →' : 'write →'}</button></div>
        <div className="srow"><b>model license</b><span className="dim">{lic.trim() ? `${words(lic)} words` : 'not written yet'}</span><button className="open" onClick={() => setPage(page === 'license' ? null : 'license')}>{page === 'license' ? 'done' : lic.trim() ? 'edit →' : 'write →'}</button></div>
        {page && (
          <div className="md-edit">
            <textarea value={page === 'tos' ? tos : lic} rows={14} maxLength={20000} onChange={(e) => (page === 'tos' ? setTos(e.target.value) : setLic(e.target.value))} placeholder={'## a heading\n- a list item, with **bold** and a [link](https://example.com)'} aria-label={page === 'tos' ? 'terms' : 'model license'} />
            <small className="hint">## headings, - lists, **bold** and [links](https://…). the page keeps your order. the license shows as the last part of the terms page, at /c/tos#license.</small>
            <div className="acts">
              <Save dirty={page === 'tos' ? tosDirty : licDirty} busy={busy} onClick={() => save(page === 'tos' ? { tos } : { license: lic }, page === 'tos' ? 'terms saved ♡' : 'license saved ♡')} />
              <a className="add" href="/c/tos" target="_blank" rel="noreferrer">open the page</a>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
