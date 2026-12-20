'use client'
// The terms as a sheet on top of the page instead of a page of their own: the draft stays where it is.
// It shows /c/tos?embed=1 (same reading rules: the page marks the terms read, the order form listens), opened from anywhere with openTerms().
import { useEffect, useRef, useState } from 'react'

export const openTerms = (anchor = '') => window.dispatchEvent(new CustomEvent('ck:terms', { detail: { anchor } }))

export default function TermsSheet() {
  const [at, setAt] = useState<string | null>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const open = (e: Event) => setAt((e as CustomEvent<{ anchor?: string }>).detail?.anchor ?? '')
    const msg = (e: MessageEvent) => { if (e.origin === location.origin && e.data === 'ck:terms-close') setAt(null) }
    window.addEventListener('ck:terms', open); window.addEventListener('message', msg)
    return () => { window.removeEventListener('ck:terms', open); window.removeEventListener('message', msg) }
  }, [])
  useEffect(() => {
    if (at === null) return
    document.body.classList.add('ck-noscroll')
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setAt(null) }
    addEventListener('keydown', key)
    closeBtn.current?.focus()
    return () => { document.body.classList.remove('ck-noscroll'); removeEventListener('keydown', key) }
  }, [at])
  if (at === null) return null
  return (
    <div className="termsheet" role="dialog" aria-modal="true" aria-label="terms and license" onClick={(e) => { if (e.target === e.currentTarget) setAt(null) }}>
      <div className="tsbox">
        <button ref={closeBtn} className="tsx" onClick={() => setAt(null)} aria-label="close the terms">×</button>
        <iframe title="terms" src={`/c/tos?embed=1${at ? '#' + at : ''}`} />
      </div>
    </div>
  )
}
