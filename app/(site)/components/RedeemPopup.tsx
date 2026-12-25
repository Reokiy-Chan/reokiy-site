'use client'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { backend } from '../lib/backend'
import { markTrip } from '../mascot/trip'
import { setTwinPose } from '../mascot/director'
import { say } from '../mascot/bubble'
import MascotSlot from './MascotSlot'
import { confetti, reducedMotion, wait } from '../lib/motion'
import { useMockupMode } from '../lib/useMockupMode'
import { isGameId, type GameId } from '@/app/lib/games'
import type { Prize } from '../redeem/prize'
import VrcPlusCard from '@/app/components/VrcPlusCard'
import Popup, { type PopupHandle } from './Popup'
import '../styles/sections/pRedeem.css'

/** Success body of POST /api/redeem (fields the popup uses; the route sends more, see app/api/redeem/route.ts). */
export interface RedeemReward {
  rewardType: 'link' | 'text' | 'image' | 'fansly' | 'vrcplus'
  /** vrchat plus gift: months it is worth */
  plusMonths?: number
  rewardContent: string
  rewardTitle: string | null
  giftAnimation: boolean
  giftBoxColor?: string
  giftRibbonColor?: string
  scratchCard?: boolean
  /** Which minigame stages the reveal. 'classic' = the gift box / plain reward below (codes made before the games existed). */
  game: GameId | 'classic'
}

/** Lets a section react to a redeem attempt (the raffles mascot checks the code with a magnifier). */
export interface RedeemHooks {
  /** Authenticated redemption for an order, using the same presentation. */
  redeem?: (code: string) => Promise<Response>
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

const TYPES = ['link', 'text', 'image', 'fansly', 'vrcplus']
function parseReward(d: unknown): RedeemReward | null {
  const o = d as Partial<RedeemReward> | null
  if (!o || typeof o !== 'object' || !TYPES.includes(o.rewardType as string) || typeof o.rewardContent !== 'string') return null
  return {
    rewardType: o.rewardType as RedeemReward['rewardType'],
    rewardContent: o.rewardContent,
    rewardTitle: typeof o.rewardTitle === 'string' && o.rewardTitle ? o.rewardTitle : null,
    ...(typeof o.plusMonths === 'number' && o.plusMonths > 0 ? { plusMonths: o.plusMonths } : {}),
    giftAnimation: o.giftAnimation === true,
    ...(typeof o.giftBoxColor === 'string' ? { giftBoxColor: o.giftBoxColor } : {}),
    ...(typeof o.giftRibbonColor === 'string' ? { giftRibbonColor: o.giftRibbonColor } : {}),
    scratchCard: o.scratchCard === true,
    game: isGameId((o as { game?: unknown }).game) ? ((o as { game: GameId }).game) : 'classic',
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
  const busyRef = useRef(false)
  const lazy = useRef<{ shell: { start(o: unknown): Promise<void>; stop(): void } } | null>(null)
  const mockup = useMockupMode()
  const [open, setOpen] = useState(false)
  const [origin, setOrigin] = useState<HTMLElement | null>(null)
  const [code, setCode] = useState('')
  const [err, setErr] = useState(HINT)
  const [busy, setBusy] = useState(false)
  const [reward, setReward] = useState<RedeemReward | null>(null)
  const [giftOpen, setGiftOpen] = useState(false)
  const [pending, setPending] = useState<string | null>(null)
  const [prize, setPrize] = useState<Prize | null>(null) // set while a minigame stages the reveal
  const [side, setSide] = useState(false) // the 3D twin stands beside the popup while a game plays (>= 1100px)
  const [cheer, setCheer] = useState(false) // her twin leans out over the dialog once a code is accepted

  /** Stops a running show: session, loop, listeners, audio. Safe to call any time. */
  const stopShow = useCallback(() => {
    lazy.current?.shell.stop()
  }, [])

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      lazy.current?.shell.stop()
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
    if (busyRef.current) return
    if (v.length < 4) {
      shake()
      setErr(mockup ? 'Hmm, that code looks too short. (mockup: any 4+ characters work)' : 'Hmm, that code looks too short.')
      return
    }
    const id = ++run.current
    busyRef.current = true
    setBusy(true)
    setErr(HINT)
    hooks.current?.onCheck?.()
    let res: Response | null = null
    try {
      res = await (hooks.current?.redeem ?? backend.redeem)(v)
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
    const free = () => {
      busyRef.current = false
      setBusy(false)
    }
    if (!res) {
      free()
      setErr('Connection error. Please try again.')
      shake()
      hooks.current?.onResult?.(false)
      return
    }
    if (!res.ok) {
      free()
      shake()
      hooks.current?.onResult?.(false)
      return
    }
    const r = parseReward(data)
    if (!r) {
      free()
      setErr('Something went wrong.')
      shake()
      hooks.current?.onResult?.(false)
      return
    }
    markTrip({ redeemed: true })
    hooks.current?.onResult?.(true)
    setReward(r)
    setGiftOpen(false)
    const classic = () => {
      free()
      setCheer(true)
      pop.current?.step(r.giftAnimation ? 'gift' : 'reward')
    }
    if (r.game === 'classic') return classic()
    // a minigame stages the reveal: the reward is already consumed, it only decides the show. Loaded now, never with the page.
    const rTitle = r.rewardTitle ?? (r.rewardType === 'image' ? 'Exclusive photo ♡' : 'A little something ♡')
    const dlg = codeBox.current?.closest('dialog')
    let mod: Awaited<ReturnType<typeof import('../redeem').loadRedeem>> | null = null
    try {
      mod = await (await import('../redeem')).loadRedeem(r.game)
    } catch {
      mod = null
    }
    if (!alive.current || id !== run.current) return
    if (!mod || !dlg) return classic()
    const href = safeHref(r.rewardContent)
    const pz = mod.makePrize({ type: r.rewardType, code: v, title: rTitle, image: r.rewardType === 'image' ? href : null })
    lazy.current = mod
    flushSync(() => setPrize(pz)) // the reveal card's markup must exist before the show starts measuring
    free()
    void mod.shell.start({ dlg, prize: pz, game: r.game, setStep: (n: string) => pop.current?.step(n), onSide: (on: boolean) => { if (alive.current) setSide(on) } })
  }, [mockup])

  const api = useMemo<RedeemApi>(
    () => ({
      open(from, c, h) {
        run.current++
        lazy.current?.shell.stop()
        busyRef.current = false
        setPrize(null)
        setSide(false)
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

  // the show is over with the dialog: drop its markup
  useEffect(() => {
    if (!open) setPrize(null)
  }, [open])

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
  const isPlus = reward?.rewardType === 'vrcplus'
  const asText = reward && !isPlus && (reward.rewardType === 'text' || reward.rewardType === 'fansly' || reward.scratchCard || !href)
  const isLink = !!reward && !asText && reward.rewardType !== 'image' && !!href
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
        onClosing={stopShow}
        onClose={() => {
          run.current++
          busyRef.current = false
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
              aria-describedby="rErr"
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
          <small className="fine" id="rErr" role="status" aria-atomic="true">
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
          {reward && isPlus && <VrcPlusCard months={reward.plusMonths ?? 1} code={href ? undefined : reward.rewardContent} />}
          {reward && asText && <div className="rtxt">{reward.rewardContent}</div>}
          {reward && !asText && href && (
            <a className="btnp" href={href} target="_blank" rel="noopener noreferrer">
              {isPlus ? 'claim your plus ↗' : 'open reward ↗'}
            </a>
          )}
        </div>
        <div className="pst" data-s="check">
          <span className="kick">one sec</span>
          <h3>checking…</h3>
          <div className="chk" id="chkCode" />
          <small className="fine">she's reading it very carefully.</small>
        </div>
        <div className="pst" data-s="play">
          <div className="phead">
            <span className="kick" id="gKick" />
            <h3 id="gTitle" />
          </div>
          <div className="gwrap" id="gWrap">
            <div className="ghost" id="gHost" />
          </div>
          <p className="hint" id="gHint" />
        </div>
        <div className="pst" data-s="reveal">
          <div className="rc" id="rc">
            <div className="rc-img">
              {prize && <img id="rcImg" alt={prize.title} src={prize.img} onError={(e) => e.currentTarget.parentElement?.classList.add('miss')} />}
              <span className="rc-ph" id="rcPh">{prize?.id[0]}</span>
            </div>
            <span className="kick">redeemed ♡</span>
            <b className="rc-name" id="rcName">{title}</b>
            <small className="fine" id="rcMeta">code {prize?.code}</small>
            {reward && isPlus && <VrcPlusCard months={reward.plusMonths ?? 1} code={href ? undefined : reward.rewardContent} />}
            {reward && asText && <div className="rtxt">{reward.rewardContent}</div>}
            <div className="row2">
              {isLink && href && (
                <a className="btnp" href={href} target="_blank" rel="noopener noreferrer">
                  {isPlus ? 'claim your plus ↗' : 'open reward ↗'}
                </a>
              )}
              {reward?.rewardType === 'image' && href && (
                <a className="gbtn" href={href} target="_blank" rel="noopener noreferrer">
                  view full ↗
                </a>
              )}
              <button className={isLink ? 'gbtn' : 'btnp'} type="button" data-close>
                yay ♡
              </button>
            </div>
          </div>
        </div>
        {prize && (
          <>
            <button className="pmute" id="pMute" type="button" aria-pressed="false" aria-label="mute sound" title="sound">
              ♪
            </button>
            <div className="fxl" aria-hidden="true" />
            <div className="rgm" data-mode={side ? 'side' : 'peek'} aria-hidden="true">
              <div className="say" hidden />
              {mockup && <div className="act" />}
            </div>
          </>
        )}
        <MascotSlot id="rdm" twin shot={!side ? 'face' : 'bust'} w={!side ? 120 : 200} h={!side ? 105 : 210} away={!open} className="rdm" label="" />
      </Popup>
    </RedeemCtx.Provider>
  )
}
