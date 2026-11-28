'use client'
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode, type Ref } from 'react'
import { reducedMotion } from '../lib/motion'
import '../styles/sections/popup.css'

export interface PopupHandle {
  /** Show the `.pst[data-s=name]` step, hide the others. */
  step(name: string): void
}

interface Props {
  id: 'pRaffle' | 'pRedeem' | 'pPromo'
  open: boolean
  onClose: () => void
  /** Element the popup scales out of (centre). null = dialog centre. */
  origin: HTMLElement | null
  /** Step shown on open (default: the first `.pst`). */
  initialStep?: string
  wide?: boolean
  /** Called the moment a close starts (before the leave animation), so a running show can stop at once. */
  onClosing?: () => void
  /** Caption of the peeking mini mascot placeholder. */
  mascotLabel?: ReactNode
  ref?: Ref<PopupHandle>
  children: ReactNode
}

export default function Popup({ id, open, onClose, onClosing, origin, initialStep, wide, mascotLabel, ref, children }: Props) {
  const dlg = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const closing = useRef(false)
  const [stepName, setStep] = useState<string | undefined>(initialStep)

  useImperativeHandle(ref, () => ({ step: setStep }), [])

  // Reflect the current step on the .pst children (mockup classes).
  useLayoutEffect(() => {
    const d = dlg.current
    if (!d) return
    const steps = [...d.querySelectorAll<HTMLElement>('.pst')]
    const cur = stepName ?? steps[0]?.dataset.s
    steps.forEach((p) => p.classList.toggle('on', p.dataset.s === cur))
  })

  const close = useCallback(async () => {
    const d = dlg.current
    if (!d || !d.open || closing.current) return
    closing.current = true
    onClosing?.()
    try {
      const kf = reducedMotion()
        ? [{ opacity: 1 }, { opacity: 0 }]
        : [{ transform: 'none', opacity: 1 }, { transform: 'scale(.85) translateY(20px)', opacity: 0 }]
      await d.animate(kf, { duration: reducedMotion() ? 120 : 220, easing: 'ease-in' }).finished.catch(() => {})
      d.close()
      const back = opener.current
      opener.current = null
      if (back && back.isConnected) back.focus()
    } finally {
      closing.current = false
    }
    onClose()
  }, [onClose, onClosing])

  useEffect(() => {
    const d = dlg.current
    if (!d) return
    if (!open) {
      if (d.open && !closing.current) d.close()
      return
    }
    if (d.open) return
    opener.current = origin ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null)
    setStep(initialStep)
    d.showModal()
    const r = origin?.getBoundingClientRect()
    const b = d.getBoundingClientRect()
    d.style.transformOrigin = `${r ? r.left + r.width / 2 - b.left : b.width / 2}px ${r ? r.top + r.height / 2 - b.top : b.height / 2}px`
    if (reducedMotion()) d.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 })
    else
      d.animate(
        [
          { transform: 'scale(.15)', opacity: 0 },
          { transform: 'scale(1.04)', opacity: 1, offset: 0.6 },
          { transform: 'none' },
        ],
        { duration: 520, easing: 'cubic-bezier(.34,1.56,.64,1)' },
      )
  }, [open, origin, initialStep])

  const onClick = (e: MouseEvent<HTMLDialogElement>) => {
    const d = e.currentTarget
    const t = e.target as HTMLElement
    if (t === d) {
      const r = d.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) void close()
    }
    if (t.closest('[data-close]')) void close()
    const g = t.closest<HTMLElement>('[data-go]')
    if (g?.dataset.go) setStep(g.dataset.go)
  }

  return (
    <dialog
      ref={dlg}
      id={id}
      className={wide ? 'pop wide' : 'pop'}
      data-step={stepName}
      onClick={onClick}
      onCancel={(e) => {
        e.preventDefault()
        void close()
      }}
    >
      <div className="pin3">
        <span className="pm">{mascotLabel ?? <>mini mascot<br />peeking</>}</span>
      </div>
      <button className="px" type="button" aria-label="Close" data-close>
        ✕
      </button>
      {children}
    </dialog>
  )
}
