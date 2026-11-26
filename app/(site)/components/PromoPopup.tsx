'use client'
// The welcome popup of a running promotion. Same dialog as the raffle and redeem popups; a gift code opens the real redeem flow.
import { useEffect, useState } from 'react'
import { useLivePrices } from '../../lib/commissions/useLivePrices'
import Popup from './Popup'
import { useRedeem } from './RedeemPopup'

const SEEN = 'rk_promo_seen'
const read = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN) ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}
const remember = (id: string) => {
  try {
    localStorage.setItem(SEEN, JSON.stringify([...read(), id].slice(-30)))
  } catch {}
}

/** `ready`: the page is revealed (loader and age gate done). `redeemHere`: this page has the redeem popup. `go`: where the main button leads for a plain discount */
export default function PromoPopup({ ready, redeemHere, go }: { ready: boolean; redeemHere?: boolean; go: { href: string; label: string } }) {
  const live = useLivePrices(null, 60_000)
  const redeem = useRedeem()
  const [open, setOpen] = useState(false)
  const [id, setId] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const promo = live?.promos.find((p) => p.popup && p.id === id) ?? null

  useEffect(() => {
    if (!ready || id || !live) return
    const seen = read()
    const next = live.promos.find((p) => p.popup && !seen.includes(p.id))
    if (!next) return
    const t = setTimeout(() => {
      setId(next.id)
      setOpen(true)
    }, 1500)
    return () => clearTimeout(t)
  }, [ready, live, id])

  const close = () => {
    setOpen(false)
    if (id) remember(id)
  }
  const copy = async () => {
    if (!promo) return
    try {
      await navigator.clipboard.writeText(promo.code)
      setCopied(true)
    } catch {}
  }
  const body = promo?.popup ? promo.popup.body.replace(/\{code\}/gi, promo.code) : ''

  return (
    <Popup id="pPromo" open={open && !!promo} onClose={close} origin={null} mascotLabel={<>mini mascot<br />with a gift</>}>
      <div className="pst" data-s="promo">
        <span className="kick">{promo?.kind === 'gift' ? 'a gift for you' : promo?.code ? 'a code for you' : 'right now'}</span>
        <h3>{promo?.popup?.title}</h3>
        {body && <p>{body}</p>}
        {promo?.code && (
          <div className="codein" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input readOnly value={promo.code} aria-label="Code" onFocus={(e) => e.currentTarget.select()} />
            <button className="btnp" type="button" onClick={() => void copy()}>{copied ? 'copied' : 'copy'}</button>
          </div>
        )}
        {promo?.kind === 'gift' && promo.code && redeemHere ? (
          <button className="btnp" type="button" onClick={() => { const c = promo.code; close(); setTimeout(() => redeem.open(null, c), 350) }}>redeem it now →</button>
        ) : (
          <a className="btnp" href={go.href} onClick={close}>{go.label}</a>
        )}
        <small className="fine">{promo?.end ? `ends ${new Date(promo.end).toLocaleDateString([], { dateStyle: 'medium' })}` : ''}</small>
      </div>
    </Popup>
  )
}
