'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { ReactNode } from 'react'
import type { HomeData } from '../lib/types'
import TopBar from './TopBar'
import Keys from './Keys'
import Airi from './Airi'
import Toasts, { type ToastItem } from './Toasts'

export interface ShellApi {
  say(text: string): void
  toast(text: string, link?: { href: string; label: string }): void
  setStatus(s: HomeData['status']): void
}

const ShellContext = createContext<ShellApi | null>(null)
const SlotContext = createContext<{ wall: HTMLElement | null; mods: HTMLElement | null }>({ wall: null, mods: null })

export function useShell(): ShellApi {
  const api = useContext(ShellContext)
  if (!api) throw new Error('useShell must be used inside <Shell>')
  return api
}

/** Wall screen slot: content renders inside the lit screen. */
export function Wall({ children }: { children?: ReactNode }) {
  const { wall } = useContext(SlotContext)
  return wall ? createPortal(children, wall) : null
}

/** Module row slot: content renders on the deck. */
export function Mods({ children }: { children?: ReactNode }) {
  const { mods } = useContext(SlotContext)
  return mods ? createPortal(children, mods) : null
}

const QUIET: HomeData['status'] = { mode: 'quiet', attackMode: false, threats10m: 0 }
let toastSeq = 0

export default function Shell({ children }: { children: ReactNode }) {
  const [status, setStatusState] = useState<HomeData['status']>(QUIET)
  const [bubble, setBubble] = useState({ text: "hi, i'm watching the world for you ♡", n: 0 })
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [slots, setSlots] = useState<{ wall: HTMLElement | null; mods: HTMLElement | null }>({ wall: null, mods: null })

  const say = useCallback((text: string) => setBubble(b => ({ text, n: b.n + 1 })), [])
  const toast = useCallback((text: string, link?: { href: string; label: string }) => {
    setToasts(t => [...t.slice(-2), { id: ++toastSeq, text, link }])
  }, [])
  const dropToast = useCallback((id: number) => setToasts(t => t.filter(x => x.id !== id)), [])
  const setStatus = useCallback((s: HomeData['status']) => setStatusState(s), [])

  const api = useMemo<ShellApi>(() => ({ say, toast, setStatus }), [say, toast, setStatus])
  const wallRef = useRef<HTMLDivElement>(null)
  const modsRef = useRef<HTMLDivElement>(null)
  useEffect(() => { setSlots({ wall: wallRef.current, mods: modsRef.current }) }, [])

  const mode = status.mode
  return (
    <ShellContext.Provider value={api}>
      <SlotContext.Provider value={slots}>
        <div className={mode === 'attack' ? 'alarm' : mode === 'maintenance' ? 'maint' : ''}>
          <TopBar status={status} say={say} toast={toast} />
          <div className="wallscr" ref={wallRef} />
          <div className="deckwrap">
            <Airi text={bubble.text} n={bubble.n} />
            <div className="deck">
              <div className="ledrow" aria-hidden="true">
                {Array.from({ length: 12 }, (_, i) => <span className="led" key={i} />)}
              </div>
              <Keys toast={toast} />
              <div className="mods" ref={modsRef} />
            </div>
          </div>
        </div>
        {children}
        <Toasts items={toasts} onDone={dropToast} />
      </SlotContext.Provider>
    </ShellContext.Provider>
  )
}
