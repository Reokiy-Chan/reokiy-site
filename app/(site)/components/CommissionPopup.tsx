'use client'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { COMMISSION_TIERS } from '../content/commissions'
import { backend } from '../lib/backend'
import { reducedMotion, wait } from '../lib/motion'
import Popup, { type PopupHandle } from './Popup'
import '../styles/sections/pComm.css'

interface Props {
  open: boolean
  onClose: () => void
  origin: HTMLElement | null
  /** Tier chip to select when the popup opens (null keeps the current one). */
  tier: number | null
  shopClosed: boolean
  slotsLeft: number
  slotsTotal: number
  /** Called after a request was accepted (queue counter +1, mascot caption). */
  onSubmitted: (chosen: number) => void
}

interface Slip { type: string; number: number; position: number }

export default function CommissionPopup({ open, onClose, origin, tier, shopClosed, slotsLeft, slotsTotal, onSubmitted }: Props) {
  const pop = useRef<PopupHandle>(null)
  const slipRef = useRef<HTMLDivElement>(null)
  const stapleRef = useRef<HTMLSpanElement>(null)
  const [chosen, setChosen] = useState(0)
  const [slip, setSlip] = useState<Slip>({ type: COMMISSION_TIERS[0].name, number: 43, position: 5 })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  useEffect(() => {
    if (open) {
      if (tier != null) setChosen(tier)
      setError('')
    }
  }, [open, tier])

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (busy) return
    const f = new FormData(e.currentTarget)
    const type = COMMISSION_TIERS[chosen].name
    setBusy(true)
    setError('')
    let res
    try {
      res = await backend.submitCommission({
        tier: type,
        idea: String(f.get('idea') ?? '').trim(),
        references: [],
        discord: String(f.get('discord') ?? '').trim(),
        ...(f.get('needed') ? { neededBy: String(f.get('needed')) } : {}),
        adult: true,
      })
    } catch {
      res = { ok: false as const, error: 'unreachable' }
    }
    if (!alive.current) return
    setBusy(false)
    if (!res.ok) {
      setError('Could not send the request right now. Try again in a moment.')
      return
    }
    setSlip({ type, number: res.number, position: res.position })
    pop.current?.step('sent')
    const s = stapleRef.current
    s?.classList.remove('hit')
    await wait(500)
    if (!alive.current) return
    s?.classList.add('hit')
    await wait(350)
    if (!alive.current) return
    if (!reducedMotion()) slipRef.current?.animate([{ transform: 'none' }, { transform: 'scale(1.06,.92)' }, { transform: 'none' }], { duration: 300 })
    onSubmitted(chosen)
  }

  const notify = (e: { currentTarget: HTMLElement }) => {
    const v = e.currentTarget.parentElement?.querySelector('input')?.value.trim()
    if (v) backend.joinWaitlist(v).catch(() => {})
  }

  return (
    <Popup
      id="pComm"
      ref={pop}
      open={open}
      onClose={onClose}
      origin={origin}
      wide
      initialStep={shopClosed ? 'closed' : 'form'}
      mascotLabel={<>mini mascot<br />holding a stapler</>}
    >
      <form className="pst" data-s="form" id="cForm" onSubmit={submit}>
        <span className="kick">request a slot · {slotsLeft} of {slotsTotal} left</span>
        <h3>What are we making?</h3>
        <div className="chips" id="cType">
          {COMMISSION_TIERS.map((t, i) => (
            <label key={t.name}>
              <input type="radio" name="t" value={t.name} checked={chosen === i} onChange={() => setChosen(i)} />
              <span>{t.name} · €{t.price}+</span>
            </label>
          ))}
        </div>
        <label className="fld">
          <span>Your idea</span>
          <textarea name="idea" required rows={4} placeholder="Outfit, world, mood, poses… the more the better." />
        </label>
        <div className="two">
          <label className="fld">
            <span>References</span>
            <div className="refdrop">drop images or paste links</div>
          </label>
          <div className="fld-col">
            <label className="fld">
              <span>Discord</span>
              <input name="discord" required placeholder="@yourname" />
            </label>
            <label className="fld">
              <span>Need it by <em>(optional)</em></span>
              <input name="needed" type="date" />
            </label>
          </div>
        </div>
        <label className="chk">
          <input type="checkbox" required /> I’m 18+ and I read the receipt (50% up front, no reselling, credit me)
        </label>
        {error && <p className="fine" role="alert">{error}</p>}
        <button className="btnp big" disabled={busy}>send request →</button>
      </form>
      <div className="pst" data-s="sent">
        <div className="slip" id="slip" ref={slipRef}>
          <b>REQUEST #{String(slip.number).padStart(4, '0')}</b>
          <hr />
          <span id="sType">{slip.type}</span>
          <br />
          status ......... IN QUEUE
          <br />
          position ............ {slip.position}
          <hr />
          she’ll DM you on Discord
          <br />
          within 48 h ♡<span className="staple" ref={stapleRef} />
        </div>
        <h3>Stapled to the queue ♡</h3>
        <p>You can track it from the shop counter. No need to ring the bell.</p>
        <button type="button" className="gbtn" data-close>back to the shop</button>
      </div>
      <div className="pst" data-s="closed">
        <h3>The shop is closed right now</h3>
        <p>All slots are taken. Leave your Discord and she’ll ping you when it opens.</p>
        <div className="codein">
          <input placeholder="@yourname" />
          <button type="button" className="btnp" data-close onClick={notify}>notify me</button>
        </div>
      </div>
    </Popup>
  )
}
