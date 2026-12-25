'use client'
// The terms as a sheet on top of the page instead of a page of their own: the draft stays where it is.
// It shows /c/tos?embed=1 (same reading rules: the page marks the terms read, the order form listens), opened from anywhere with openTerms().
import { useEffect, useRef, useState } from 'react'

export const openTerms = (anchor = '') => window.dispatchEvent(new CustomEvent('ck:terms', { detail: { anchor } }))

export default function TermsSheet() {
  const [at, setAt] = useState<string | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const isOpen = at !== null
  useEffect(() => {
    const open = (e: Event) => setAt((e as CustomEvent<{ anchor?: string }>).detail?.anchor ?? '')
    const msg = (e: MessageEvent) => { if (e.origin === location.origin && e.source === frame.current?.contentWindow && e.data === 'ck:terms-close') setAt(null) }
    window.addEventListener('ck:terms', open); window.addEventListener('message', msg)
    return () => { window.removeEventListener('ck:terms', open); window.removeEventListener('message', msg) }
  }, [])
  useEffect(() => {
    const sheet = dialog.current
    if (!isOpen || !sheet) return
    const wasLocked = document.body.classList.contains('ck-noscroll')
    document.body.classList.add('ck-noscroll')
    sheet.showModal()
    return () => {
      sheet.close()
      if (!wasLocked) document.body.classList.remove('ck-noscroll')
    }
  }, [isOpen])
  return (
    <dialog ref={dialog} className="termsheet" aria-label="terms and license" onCancel={(e) => { e.preventDefault(); setAt(null) }} onClick={(e) => { if (e.target === e.currentTarget) setAt(null) }}>
      <div className="tsbox">
        <button autoFocus className="tsx" onClick={() => setAt(null)} aria-label="close the terms">×</button>
        {isOpen && <iframe ref={frame} title="Commission terms and license" src={`/c/tos?embed=1${at ? '#' + encodeURIComponent(at) : ''}`} />}
      </div>
    </dialog>
  )
}
