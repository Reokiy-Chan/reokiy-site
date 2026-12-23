'use client'
// One configurator field, drawn from its kind and look. The same controls the lab mockup had.
import { openTerms } from './TermsSheet'
import { useState, type CSSProperties } from 'react'
import { sniff, LinkCard, eur } from './links'
import { ideaBoothIds } from '../../../lib/commissions/price'
import type { Field } from '../../../lib/commissions/types'

const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone.split('/').pop()?.replace('_', ' ').toLowerCase() ?? 'your time' } catch { return 'your time' } }
const toggle = (xs: string[], x: string) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x])
const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
const text = (v: unknown) => (typeof v === 'string' ? v : '')
const plus = (c?: number) => (c ? <em>+€{eur(c)}</em> : null)

/** the "only booth links" style message for a link that does not fit */
const wrong = (f: Field) => (f.accept?.length === 1 && f.accept[0] === 'booth' ? 'only booth links work here, so she can check the license' : `only ${(f.accept ?? []).join(' or ')} links work here`)
const fits = (f: Field, raw: string) => { const l = sniff(raw.trim()); return !!l && (!f.accept || f.accept.includes(l.kind)) }

export default function FieldInput({ field: f, value: v, onChange, readOnly = false, idea = '' }: { field: Field; value: unknown; onChange: (v: unknown) => void; readOnly?: boolean; idea?: string }) {
  const [draft, setDraft] = useState('')
  const ro = readOnly
  const label = (
    <span>
      {f.label}
      {f.required && f.hint ? <em className="req">{f.hint}</em> : f.kind === 'links' && f.hint ? <em className="req">{f.hint}</em> : null}
      {f.look === 'slots' && <small>{f.hint ? `${f.hint} · ` : ''}{tz()}</small>}
      {f.id === 'license' && <a href="/c/tos#license" onClick={(e) => { e.preventDefault(); openTerms('license') }}>read it</a>}
    </span>
  )
  let body
  if (f.kind === 'number' && f.number) {
    const n = f.number
    const q = typeof v === 'number' ? v : n.included
    body = (
      <div className="qty">
        <button disabled={ro || q <= n.included} onClick={() => onChange(q - n.step)} aria-label="less">−</button>
        <b key={q}>{q}</b>
        <button disabled={ro || q >= n.max} onClick={() => onChange(q + n.step)} aria-label="more">+</button>
        <small>{n.included} included · +€{eur(n.eachCents)} per {n.step > 1 ? `${n.step} ${n.unit}` : n.unit.replace(/s$/, '')}</small>
      </div>
    )
  } else if (f.kind === 'multi' && f.look === 'ratio') {
    const on = list(v)
    body = <div className="fmts">{(f.options ?? []).map((o) => { const [w, h] = o.label.split(':').map(Number); return <button key={o.id} disabled={ro} className={on.includes(o.id) ? 'on' : ''} onClick={() => onChange(toggle(on, o.id))}><i style={{ aspectRatio: `${w || 1}/${h || 1}` }} />{o.label}</button> })}</div>
  } else if (f.kind === 'multi' && f.look === 'cast') {
    const on = list(v)
    body = <div className="cast">{(f.options ?? []).map((o) => <button key={o.id} disabled={ro} className={on.includes(o.id) ? 'on' : ''} style={{ '--c': o.color } as CSSProperties} onClick={() => onChange(toggle(on, o.id))}><i />{o.label}</button>)}</div>
  } else if (f.kind === 'multi' && f.look === 'grid2') {
    const on = list(v)
    body = <div className="xtras grid2">{(f.options ?? []).map((o) => <button key={o.id} disabled={ro} className={on.includes(o.id) ? 'on' : ''} onClick={() => onChange(toggle(on, o.id))}><i />{o.label}{plus(o.priceCents)}</button>)}</div>
  } else if (f.kind === 'multi') {
    const on = list(v)
    body = <div className="seg">{(f.options ?? []).map((o) => <button key={o.id} disabled={ro} className={on.includes(o.id) ? 'on' : ''} onClick={() => onChange(toggle(on, o.id))}>{o.label}</button>)}</div>
  } else if (f.kind === 'choice') {
    const none = f.look === 'slots'
    const cur = text(v)
    body = (
      <div className={f.look === 'tall' ? 'seg tall' : 'seg'}>
        {f.id === 'license' && cur === 'creator' && !(f.options ?? []).some((o) => o.id === cur) && <button disabled className="on"><b>creator</b><small>existing license</small></button>}
        {none && <button disabled={ro} className={!cur ? 'on' : ''} onClick={() => onChange('')}>no, just send it</button>}
        {(f.options ?? []).map((o) => (
          <button key={o.id} disabled={ro} className={cur === o.id ? 'on' : ''} onClick={() => onChange(o.id)}>
            {f.look === 'tall' ? <><b>{o.label}</b>{o.sub && <small>{o.sub}</small>}</> : <>{o.label}{o.priceCents ? ` +€${eur(o.priceCents)}` : ''}</>}
          </button>
        ))}
      </div>
    )
  } else if (f.kind === 'link') {
    const s = text(v)
    const l = s ? sniff(s.trim()) : null
    const bad = !!s && !fits(f, s)
    body = (
      <>
        <input readOnly={ro} value={s} onChange={(e) => onChange(e.target.value)} placeholder={f.required ? 'https://…' : f.hint} className={bad ? 'bad' : ''} />
        {l && !bad && l.kind !== 'web' && <div className="cards"><LinkCard l={l} /></div>}
        {bad && f.accept && <small className="err">{wrong(f)}</small>}
      </>
    )
  } else if (f.kind === 'links') {
    const mine = list(v)
    const derived = f.boothPriced ? ideaBoothIds(idea) : []
    const idOf = (u: string) => sniff(u)?.id ?? u
    const rows = [...derived.map((id) => ({ id, url: `https://booth.pm/ja/items/${id}`, auto: true })), ...mine.filter((u) => !derived.includes(idOf(u))).map((u) => ({ id: idOf(u), url: u, auto: false }))]
    const t = draft.trim()
    const badNew = !!t && !fits(f, t)
    const add = () => { if (!t || badNew) return; if (!rows.some((r) => r.id === idOf(t))) onChange([...mine, t]); setDraft('') }
    body = (
      <>
        <form className="addasset" onSubmit={(e) => { e.preventDefault(); add() }}>
          <input readOnly={ro} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={f.accept?.length === 1 && f.accept[0] === 'booth' ? 'outfit or prop: booth product link' : 'paste a link'} className={badNew ? 'bad' : ''} />
          <button disabled={ro || !t || badNew}>add</button>
        </form>
        {badNew && <small className="err">{f.accept?.length === 1 && f.accept[0] === 'booth' ? 'only booth links work here, she buys and checks the license' : wrong(f)}</small>}
        {rows.length > 0 && (
          <div className="alist">
            {rows.map((r) => { const l = sniff(r.url); return l && (
              <div key={r.id} className="arow"><LinkCard l={l} />
                {r.auto ? <small>from your idea</small> : !ro && <button type="button" onClick={() => onChange(mine.filter((u) => idOf(u) !== r.id))} aria-label="remove">✕</button>}
              </div>
            ) })}
          </div>
        )}
      </>
    )
  } else if (f.kind === 'checkbox') {
    body = <div className="checks"><button disabled={ro} className={v === true ? 'on' : ''} onClick={() => onChange(v !== true)}><i />{f.hint ?? f.label}</button></div>
  } else if (f.kind === 'date') {
    body = <input type="date" readOnly={ro} value={text(v)} onChange={(e) => onChange(e.target.value)} />
  } else {
    body = <input readOnly={ro} value={text(v)} onChange={(e) => onChange(e.target.value)} placeholder={f.hint} />
  }
  return <div className="fld">{label}{body}</div>
}
