'use client'
// A small popup for the console. It renders into the .console root (so the console styles and fonts apply and the
// tilted deck cannot trap a fixed element), closes on Escape or a click on the backdrop and gives focus back on close.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { ReactNode } from 'react'

export default function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const [root, setRoot] = useState<Element | null>(null)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { setRoot(document.querySelector('.console')) }, [])
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }
    document.addEventListener('keydown', key)
    box.current?.focus()
    return () => { document.removeEventListener('keydown', key); back?.focus?.() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  if (!root) return null
  return createPortal(
    <div className="mback" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className={'mbox' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={title} ref={box} tabIndex={-1}>
        <div className="mhead"><b className="g">{title}</b><button type="button" className="mx" aria-label="close" onClick={onClose}>✕</button></div>
        {children}
      </div>
    </div>,
    root,
  )
}
