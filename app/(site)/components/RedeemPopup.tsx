'use client'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { backend } from '../lib/backend'
import { markTrip } from '../mascot/trip'
import { setTwinPose } from '../mascot/director'
import { say } from '../mascot/bubble'
import MascotSlot from './MascotSlot'
import { confetti, reducedMotion, wait } from '../lib/motion'
import { useMockupMode } from '../lib/useMockupMode'
import Popup, { type PopupHandle } from './Popup'
import '../styles/sections/pRedeem.css'

/** Success body of POST /api/redeem (fields the popup uses; the route sends more, see app/api/redeem/route.ts). */
export interface RedeemReward {
  rewardType: 'link' | 'text' | 'image' | 'fansly'
  rewardContent: string
  rewardTitle: string | null
  giftAnimation: boolean
  giftBoxColor?: string
  giftRibbonColor?: string
  scratchCard?: boolean
}

/** Lets a section react to a redeem attempt (the raffles mascot checks the code with a magnifier). */
export interface RedeemHooks {
  /** A code is being checked. */
  onCheck?: () => void
  /** The check ended: true when the code was accepted. */
  onResult?: (ok: boolean) => void
  /** The popup closed or reopened before the check ended: no result will come. */
  onAbort?: () => void
}

export interface RedeemApi {
  /** Open the redeem popup out of `from`. With a `code` it submits itself after a beat. */
  open(from: HTMLElement | null, code?: string, hooks?: RedeemHooks): void
}

const RedeemCtx = createContext<RedeemApi>({ open() {} })
/** Open the redeem popup from anywhere under <RedeemProvider> (the links ticket, the raffles field). */
export const useRedeem = (): RedeemApi => useContext(RedeemCtx)

const HINT = 'Codes come from streams, raffles and secret places.'
const STATUS_MSG: Record<number, string> = {
  404: 'Invalid code. Check for typos.',
  410: 'This code has already been used.',
  429: 'Slow down, too many attempts.',
  503: 'Redeem is temporarily disabled.',
}

const TYPES = ['link', 'text', 'image', 'fansly']
function parseReward(d: unknown): RedeemReward | null {
  const o = d as Partial<RedeemReward> | null
  if (!o || typeof o !== 'object' || !TYPES.includes(o.rewardType as string) || typeof o.rewardContent !== 'string') return null
  return {
    rewardType: o.rewardType as RedeemReward['rewardType'],
    rewardContent: o.rewardContent,
    rewardTitle: typeof o.rewardTitle === 'string' && o.rewardTitle ? o.rewardTitle : null,
    giftAnimation: o.giftAnimation === true,
    ...(typeof o.giftBoxColor === 'string' ? { giftBoxColor: o.giftBoxColor } : {}),
    ...(typeof o.giftRibbonColor === 'string' ? { giftRibbonColor: o.giftRibbonColor } : {}),
    scratchCard: o.scratchCard === true,
  }
}

/** http(s) and same-site paths only. */
const safeHref = (s: string): string | null => (/^(https?:\/\/|\/(?!\/))/i.test(s.trim()) ? s.trim() : null)
const isColor = (s?: string) => (s && /^#[0-9a-f]{3,8}$/i.test(s) ? s : undefined)

export function RedeemProvider({ children }: { children: ReactNode }) {
  const pop = useRef<PopupHandle>(null)
  const codeBox = useRef<HTMLDivElement>(null)
  const giftEl = useRef<HTMLDivElement>(null)
  const run = useRef(0)
  const hooks = useRef<RedeemHooks | undefined>(undefined)
  const alive = useRef(true)
  const mockup = useMockupMode()
  const [open, setOpen] = useState(false)
  const [origin, setOrigin] = useState<HTMLElement | null>(null)
  const [code, setCode] = useState('')
  const [err, setErr] = useState(HINT)
  const [busy, setBusy] = useState(false)
  const [reward, setReward] = useState<RedeemReward | null>(null)
  const [giftOpen, setGiftOpen] = useState(false)
  const [pending, setPending] = useState<string | null>(null)
  const [cheer, setCheer] = useState(false) // her twin leans out over the dialog once a code is accepted

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const shake = () => {
    const c = codeBox.current
    if (!c) return
    c.classList.remove('bad')
    void c.offsetWidth
    c.classList.add('bad')
  }

  const submit = useCallback(async (raw: string) => {
    const v = raw.trim()
    if (v.length < 4) {
      shake()
      setErr(mockup ? 'Hmm, that code looks too short. (mockup: any 4+ characters work)' : 'Hmm, that code looks too short.')
      return
    }
    const id = ++run.current
    setBusy(true)
    setErr(HINT)
    hooks.current?.onCheck?.()
    let res: Response | null = null
    try {
      res = await backend.redeem(v)
    } catch {
      res = null
    }
    let data: unknown = null
    if (res?.ok) data = await res.json().catch(() => null)
    else if (res) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null
      if (alive.current && id === run.current) setErr(STATUS_MSG[res.status] ?? body?.error ?? 'Something went wrong.')
    }
    if (!alive.current || id !== run.current) return
    setBusy(false)
    if (!res) {
      setErr('Connection error. Please try again.')
      shake()
      hooks.current?.onResult?.(false)
      return
    }
    if (!res.ok) {
      shake()
      hooks.current?.onResult?.(false)
      return
    }
    const r = parseReward(data)
    if (!r) {
      setErr('Something went wrong.')
      shake()
      hooks.current?.onResult?.(false)
      return
    }
    markTrip({ redeemed: true })
    hooks.current?.onResult?.(true)
    setCheer(true)
    setReward(r)
    setGiftOpen(false)
    pop.current?.step(r.giftAnimation ? 'gift' : 'reward')
  }, [mockup])

  const api = useMemo<RedeemApi>(
    () => ({
      open(from, c, h) {
        run.current++
        hooks.current?.onAbort?.()
        hooks.current = h
        setCheer(false)
        setOrigin(from)
        setCode(c ?? '')
        setErr(HINT)
        setBusy(false)
        setReward(null)
        setGiftOpen(false)
        setPending(c ? c : null)
        setOpen(true)
      },
    }),
    [],
  )

  // accepted: the twin pops over the dialog, waves and says so; she leaves when it closes or reopens
  useEffect(() => {
    if (!cheer || !open || reducedMotion()) return
    setTwinPose('waveHero')
    const t = setTimeout(() => say('you got something!! ♡', { ms: 2400 }), 350)
    return () => { clearTimeout(t); setTwinPose('idle') }
  }, [cheer, open])

  // A code handed to open() submits itself half a second after the popup is up.
  useEffect(() => {
    if (!open || !pending) return
    const t = setTimeout(() => {
      setPending(null)
      void submit(pending)
    }, 500)
    return () => clearTimeout(t)
  }, [open, pending, submit])

  const openGift = async () => {
    const g = giftEl.current
    const dlg = g?.closest('dialog')
    if (!g || !dlg || giftOpen) return
    setGiftOpen(true)
    const id = run.current
    if (!reducedMotion()) {
      const r = dlg.getBoundingClientRect()
      const gr = g.getBoundingClientRect()
      confetti(dlg, gr.left - r.left + 75, gr.top - r.top + 20)
    }
    await wait(reducedMotion() ? 200 : 900)
    if (alive.current && id === run.current) pop.current?.step('reward')
  }

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      void openGift()
    }
  }

  const title = reward?.rewardTitle ?? (reward?.rewardType === 'image' ? 'Exclusive photo ♡' : 'A little something ♡')
  const href = reward ? safeHref(reward.rewardContent) : null
  const asText = reward && (reward.rewardType === 'text' || reward.rewardType === 'fansly' || reward.scratchCard || !href)
  const giftStyle = {
    '--gbox': isColor(reward?.giftBoxColor),
    '--glid': isColor(reward?.giftBoxColor) ? `color-mix(in srgb, ${reward?.giftBoxColor} 80%, #000)` : undefined,
    '--grib': isColor(reward?.giftRibbonColor),
  } as CSSProperties

  return (
    <RedeemCtx.Provider value={api}>
      {children}
      <Popup
        id="pRedeem"
        ref={pop}
        open={open}
        onClose={() => {
          run.current++
          hooks.current?.onAbort?.()
          setOpen(false)
          setCheer(false)
        }}
        origin={origin}
        initialStep="code"
        mascotLabel={<>mini mascot<br />shaking the box</>}
      >
        <div className="pst" data-s="code">
          <span className="kick">got a code?</span>
          <h3>Redeem it</h3>
          <div className="codein" ref={codeBox}>
            <input
              id="rCode"
              placeholder="XXXX-XXXX"
              maxLength={32}
              autoComplete="off"
              spellCheck={false}
              aria-label="Code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void submit(code)
              }}
            />
            <button className="btnp" id="rGo" type="button" disabled={busy} onClick={() => void submit(code)}>
              open →
            </button>
          </div>
          <small className="fine" id="rErr" role="status">
            {err}
          </small>
        </div>
        <div className="pst" data-s="gift">
          <div
            className={giftOpen ? 'gift open' : 'gift'}
            id="gift"
            ref={giftEl}
            style={giftStyle}
            title="click it"
            role="button"
            tabIndex={0}
            aria-label="Open the gift box"
            onClick={() => void openGift()}
            onKeyDown={onKey}
          >
            <span className="lid" />
            <span className="box" />
            <span className="rib" />
          </div>
          <p className="fine center">click the box (it wiggles because it’s excited)</p>
        </div>
        <div className="pst" data-s="reward">
          <span className="kick">you got</span>
          <h3>{title}</h3>
          {reward?.rewardType === 'image' && href && <div className="rimg" role="img" aria-label={title} style={{ backgroundImage: `url(${JSON.stringify(href)})` }} />}
          {reward && asText && <div className="rtxt">{reward.rewardContent}</div>}
          {reward && !asText && href && (
            <a className="btnp" href={href} target="_blank" rel="noopener noreferrer">
              open reward ↗
            </a>
          )}
        </div>
        <MascotSlot id="rdm" twin shot="bust" w={200} h={210} away={!(cheer && open)} className="rdm" label="" />
      </Popup>
    </RedeemCtx.Provider>
  )
}
