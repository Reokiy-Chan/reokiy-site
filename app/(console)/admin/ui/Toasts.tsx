'use client'

import { useEffect, useState } from 'react'

export interface ToastItem { id: number; text: string; link?: { href: string; label: string } }

function Toast({ item, onDone }: { item: ToastItem; onDone: (id: number) => void }) {
  const [out, setOut] = useState(false)
  const [hold, setHold] = useState(false)
  useEffect(() => {
    if (hold) return
    setOut(false)
    const a = setTimeout(() => setOut(true), 3250)
    const b = setTimeout(() => onDone(item.id), 3500)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [hold, item.id, onDone])
  return (
    <div
      className={'toast' + (out ? ' out' : '')}
      onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}
      onFocus={() => setHold(true)} onBlur={() => setHold(false)}
    >
      <span>{item.text}</span>
      {item.link && <a href={item.link.href}>{item.link.label}</a>}
    </div>
  )
}

export default function Toasts({ items, onDone }: { items: ToastItem[]; onDone: (id: number) => void }) {
  return (
    <div className="toasts" role="status" aria-live="polite">
      {items.map(t => <Toast key={t.id} item={t} onDone={onDone} />)}
    </div>
  )
}
