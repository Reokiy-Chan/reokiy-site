'use client'
// The rewards room: make a code in two steps (paste what they get, choose how it is wrapped), see the live codes and fix their limits.
// Talks to the existing /api/admin/codes routes; the public redeem page reads the same codes.
import { useEffect, useMemo, useState } from 'react'
import { Wall, Mods, useShell } from '../ui/Shell'
import { usePoll } from '../ui/usePoll'
import { call } from '../ui/api'
import type { RedeemCode, RewardType } from '@/app/lib/codes'
import { GAME_INFO, isGameId } from '@/app/lib/games'
import { detect, makeCode } from './detect'
import WrapPicker, { Thumb, WRAPS, wrapOf, wrapFields, defaultCfgs, type WrapId, type WrapCfgs } from './WrapPicker'
import VrcPlusCard, { plusLabel } from '@/app/components/VrcPlusCard'
import '../commissions/commissions.css'
import '../rooms.css'

type Kind = RewardType
const KINDS: { id: Kind; label: string; hint: string }[] = [
  { id: 'link', label: 'link', hint: 'drive, mega, booth…' },
  { id: 'text', label: 'text', hint: 'a code or a message' },
  { id: 'image', label: 'image', hint: 'a picture url' },
  { id: 'fansly', label: 'fansly code', hint: 'shown with the fansly look' },
  { id: 'vrcplus', label: 'vrchat plus', hint: 'a gift card' },
  { id: 'discount', label: 'discount', hint: 'off a commission' },
]
const MONTHS = [1, 3, 6, 12]
const USES: { label: string; v: number | null }[] = [{ label: '1', v: 1 }, { label: '5', v: 5 }, { label: '25', v: 25 }, { label: 'unlimited', v: null }]
const CFG_KEY = 'console.rewards.wrapcfg'
const usesLabel = (c: RedeemCode) => { const m = c.maxUses === undefined ? 1 : c.maxUses; return `${c.useCount ?? 0}/${m === null ? '∞' : m}` }

export default function RewardsRoom() {
  const { say, toast, act } = useShell()
  const list = usePoll<{ codes: RedeemCode[] }>('/api/admin/codes', 10_000)
  const [content, setContent] = useState('')
  const [kind, setKind] = useState<Kind | null>(null)
  const [title, setTitle] = useState('')
  const [label, setLabel] = useState('')
  const [code, setCode] = useState(() => makeCode())
  const [uses, setUses] = useState<number | null>(1)
  const [wrap, setWrap] = useState<WrapId>('gift-modern')
  const [cfgs, setCfgs] = useState<WrapCfgs>(defaultCfgs)
  const [picking, setPicking] = useState(false)
  const [euros, setEuros] = useState('')
  const [percent, setPercent] = useState('')
  const [months, setMonths] = useState(1)
  // a discount normally travels inside a redeem code: they redeem R, get the discount code D, spend D on the order
  const [viaRedeem, setViaRedeem] = useState(true)
  const [busy, setBusy] = useState(false)
  const [made, setMade] = useState<string | null>(null)

  // the look you gave each wrapping is remembered on this device for the next code
  useEffect(() => {
    try { const raw = JSON.parse(localStorage.getItem(CFG_KEY) ?? 'null'); if (raw && typeof raw === 'object') setCfgs((c) => { const d = defaultCfgs(); for (const k of Object.keys(d) as WrapId[]) d[k] = { ...d[k], ...(raw[k] ?? {}) }; return d }); } catch {}
  }, [])
  const setCfg = (id: WrapId, c: WrapCfgs[WrapId]) => setCfgs((all) => { const n = { ...all, [id]: c }; try { localStorage.setItem(CFG_KEY, JSON.stringify(n)) } catch {}; return n })

  const found = useMemo(() => detect(content), [content])
  const type: Kind = kind ?? found.type
  const codes = list.data?.codes ?? []
  const discountOk = Number(euros) > 0 || (Number(percent) > 0 && Number(percent) <= 100)
  const ready = !!code.trim() && (type === 'discount' ? discountOk : !!content.trim())

  const make = async () => {
    setBusy(true)
    if (type === 'discount' && viaRedeem) {
      const off = Number(euros) > 0 ? { cents: Math.round(Number(euros) * 100) } : { percent: Math.round(Number(percent)) }
      const nice = Number(euros) > 0 ? `€${euros}` : `${percent}%`
      const d = await call('/api/admin/codes', 'POST', { code: `OFF-${makeCode(6)}`, label: `${label.trim() || nice + ' off'} (discount)`, rewardType: 'discount', rewardContent: '', discount: off, maxUses: uses === null ? 'unlimited' : uses, giftAnimation: false, scratchCard: false })
      if (!d.ok) { setBusy(false); return toast(d.error ?? 'that did not work') }
      const dc = (d as unknown as { code: { code: string } }).code.code
      const r = await call('/api/admin/codes', 'POST', {
        code: code.trim().toUpperCase(), label: label.trim() || `${nice} off, via redeem`, rewardType: 'text', rewardContent: dc,
        rewardTitle: title.trim() || `${nice} off a commission: type this code when you order`, maxUses: uses === null ? 'unlimited' : uses, giftAnimation: false, scratchCard: false, ...wrapFields(wrap, cfgs[wrap]),
      })
      setBusy(false)
      if (!r.ok) return toast(r.error ?? 'that did not work')
      setMade(`${code.trim().toUpperCase()} → ${dc}`)
      act('openCapsule', 2600); say(`give them ${code.trim().toUpperCase()}. they redeem it and get ${dc} ♡`)
      setEuros(''); setPercent(''); setLabel(''); setTitle(''); setCode(makeCode()); list.refresh()
      return
    }
    const r = await call('/api/admin/codes', 'POST', {
      code: code.trim().toUpperCase(), label: label.trim() || undefined, rewardType: type, rewardContent: content.trim(), rewardTitle: title.trim() || (type === 'vrcplus' ? `VRChat Plus · ${plusLabel(months)}` : undefined), ...(type === 'vrcplus' ? { plusMonths: months } : {}),
      maxUses: uses === null ? 'unlimited' : uses, giftAnimation: false, scratchCard: false, ...(type === 'discount' ? {} : wrapFields(wrap, cfgs[wrap])),
      ...(type === 'discount' ? { discount: Number(euros) > 0 ? { cents: Math.round(Number(euros) * 100) } : { percent: Math.round(Number(percent)) } } : {}),
    })
    setBusy(false)
    if (!r.ok) return toast(r.error ?? 'that did not work')
    setMade(code.trim().toUpperCase())
    act('openCapsule', 2600)
    say(`${code.trim().toUpperCase()} is live ♡`)
    setContent(''); setKind(null); setTitle(''); setLabel(''); setEuros(''); setPercent(''); setCode(makeCode())
    list.refresh()
  }
  const setMax = async (c: RedeemCode, v: string) => {
    const r = await call(`/api/admin/codes/${c.id}`, 'PATCH', { maxUses: v === 'unlimited' ? null : Number(v) })
    if (!r.ok) toast(r.error ?? 'that did not work'); else list.refresh()
  }
  const remove = async (c: RedeemCode) => {
    if (!window.confirm(`delete ${c.code}? people who have it can no longer redeem it`)) return
    const r = await call(`/api/admin/codes/${c.id}`, 'DELETE')
    if (!r.ok) toast(r.error ?? 'that did not work'); else { say(`${c.code} is gone`); list.refresh() }
  }
  const copy = (c: string) => navigator.clipboard?.writeText(c).then(() => say(`copied ${c}`)).catch(() => toast('could not copy'))
  const live = codes.filter((c) => !c.used).length

  return (
    <>
      <Wall>
        <div className="cmr rm cmwallc">
          <div className="shop">
            <section>
              <span className="step">step 1 · what do they get?</span>
              <div className="big">{type === 'discount' ? <>name the <em>discount.</em></> : type === 'vrcplus' ? <>gift some <em>plus.</em></> : <>paste <em>anything.</em></>}</div>
              {type !== 'discount' && (
                <div className="tedit one">
                  <label>{type === 'vrcplus' ? 'the gift link or code from the vrchat store' : 'a link, a code or a message'}
                    <input value={content} placeholder={type === 'vrcplus' ? 'paste the gift link they will claim…' : 'paste a drive, mega, fansly or booth link…'} onChange={(e) => { setContent(e.target.value); setKind(null) }} />
                  </label>
                </div>
              )}
              {found.kind !== 'empty' && type !== 'discount' && <div className="srow"><b>{found.title}</b><span className="dim">{found.meta}</span></div>}
              <div className="kinds">
                {KINDS.map((k) => <button key={k.id} className={type === k.id ? 'on' : ''} onClick={() => setKind(k.id)}>{k.label}<small>{k.hint}</small></button>)}
              </div>
              {type === 'vrcplus' && (
                <div className="row wrap"><small className="dim" style={{ flex: 1 }}>worth</small>{MONTHS.map((m) => <button key={m} className={'chip' + (months === m ? ' on' : '')} onClick={() => setMonths(m)}>{plusLabel(m)}</button>)}</div>
              )}
              {type === 'discount' ? (
                <div className="tedit">
                  <label>euros off<input inputMode="decimal" value={euros} placeholder="5" onChange={(e) => { setEuros(e.target.value); setPercent('') }} /></label>
                  <label>or percent off<input inputMode="numeric" value={percent} placeholder="10" onChange={(e) => { setPercent(e.target.value); setEuros('') }} /></label>
                </div>
              ) : null}
              {type === 'discount' ? (
                <div className="row wrap" style={{ marginTop: 8 }}><button className={'chip' + (viaRedeem ? ' on' : '')} onClick={() => setViaRedeem(!viaRedeem)}>{viaRedeem ? '✓ ' : ''}hand it out through a redeem code</button><small className="dim" style={{ flex: 1 }}>{viaRedeem ? 'you give the redeem code below; they redeem it and get a discount code to use on their order' : 'the code below is the discount code itself, typed straight into the order'}</small></div>
              ) : (
                <div className="tedit">
                  <label>title they see (optional)<input maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
                  <label>your label (only you)<input maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} /></label>
                </div>
              )}
            </section>
            <section>
              <span className="step">step 2 · how does it get out?</span>
              <div className="box" style={{ display: 'grid', gap: 10 }}>
                <div className="row"><span className="g" style={{ fontSize: 28 }}>{code || '…'}</span><button className="chip" style={{ marginLeft: 'auto' }} onClick={() => setCode(makeCode())}>↻ new</button></div>
                <label className="tedit one" style={{ padding: 0, background: 'none' }}>or type your own<input maxLength={40} value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s/g, ''))} /></label>
                <div className="row wrap"><small className="dim" style={{ flex: 1 }}>uses</small>{USES.map((u) => <button key={u.label} className={'chip' + (uses === u.v ? ' on' : '')} onClick={() => setUses(u.v)}>{u.label}</button>)}</div>
              </div>
              {(type !== 'discount' || viaRedeem) && (
                <>
                <span className="kick">the unwrapping</span>
                <button type="button" className="wpick" onClick={() => setPicking(true)} aria-haspopup="dialog">
                  <Thumb id={wrap} cfg={cfgs[wrap]} />
                  <span className="t"><b>{wrapOf(wrap).label}</b><small>{wrapOf(wrap).hint} · {WRAPS.length} to choose from, tap to change or customise</small></span>
                  <span aria-hidden="true">›</span>
                </button>
                {picking && <WrapPicker value={wrap} cfgs={cfgs} onPick={setWrap} onCfg={setCfg} onClose={() => setPicking(false)} />}
                </>
              )}
              <div className="acts">
                <button className="pbtn" disabled={!ready || busy} onClick={make}>make it</button>
                <small className="dim">{ready ? `${code} · ${type}${type === 'discount' ? '' : ' · ' + wrapOf(wrap).label}` : 'fill step 1 first'}</small>
              </div>
              {made && (
                <div className="made"><small className="dim">just made</small><b>{made}</b><div className="acts"><button className="add" onClick={() => copy(made)}>copy</button></div></div>
              )}
            </section>
          </div>
        </div>
      </Wall>
      <Mods>
        <div className="cmr rm rmmods">
          <div className="mod" style={{ gridColumn: 'span 2' }}>
            <span className="kick"><span>live codes</span><span>{live} of {codes.length}</span></span>
            <div className="loglist" style={{ maxHeight: 260 }}>
              {!list.data && <p className="none">{list.error ? "can't reach the server, retrying" : 'loading ♡'}</p>}
              {list.data && !codes.length && <p className="none">no codes yet. make the first one above.</p>}
              {codes.slice(0, 60).map((c) => (
                <div key={c.id} style={c.used ? { opacity: 0.5 } : undefined}>
                  <button className="x" style={{ textAlign: 'left', font: '800 13px var(--fd)' }} onClick={() => copy(c.code)} title="copy">{c.code}</button>
                  <span className="t">{c.rewardType}</span>
                  <span className="t">{c.game === 'random' ? 'surprise' : isGameId(c.game) ? GAME_INFO[c.game].label : 'classic'}</span>
                  <span className="t">{usesLabel(c)}</span>
                  <select aria-label={`uses of ${c.code}`} value={c.maxUses === null ? 'unlimited' : String(c.maxUses ?? 1)} onChange={(e) => setMax(c, e.target.value)} style={{ width: 'auto', padding: '2px 4px', fontSize: 11 }}>
                    {[1, 5, 25, 100].map((n) => <option key={n} value={n}>{n}</option>)}
                    {c.maxUses !== null && c.maxUses !== undefined && ![1, 5, 25, 100].includes(c.maxUses) && <option value={c.maxUses}>{c.maxUses}</option>}
                    <option value="unlimited">∞</option>
                  </select>
                  <button className="chip" onClick={() => remove(c)}>delete</button>
                </div>
              ))}
            </div>
          </div>
          <div className="mod">
            <span className="kick"><span>what they see</span><span>{wrapOf(wrap).label}</span></span>
            {type === 'vrcplus' && <VrcPlusCard months={months} code={content.trim() && !/^https?:/i.test(content.trim()) ? content.trim() : 'XXXX-XXXX'} />}
            {type !== 'vrcplus' && <div className="ticket"><div><b>{title.trim() || (type === 'discount' ? 'a commission discount' : found.title || 'your reward')}</b><small>{type === 'discount' ? (Number(euros) > 0 ? `€${euros} off` : Number(percent) > 0 ? `${percent}% off` : 'set an amount') : found.meta || 'paste something first'}</small></div></div>}
            <span className="hint">codes and raffle wins reveal the same way. discounts are spent on commissions.reokiy.com, not on the redeem page.</span>
          </div>
        </div>
      </Mods>
    </>
  )
}
