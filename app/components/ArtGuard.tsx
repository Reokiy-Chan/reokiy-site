'use client'
import { useEffect } from 'react'

/** No "save image as" and no dragging pictures out: photos, the 3D canvas and anything painted with a picture. Links, text and fields keep their menu. */
export default function ArtGuard() {
  useEffect(() => {
    const isArt = (t: EventTarget | null) => {
      const el = t instanceof Element ? t : null
      if (!el || el.closest('input,textarea,[contenteditable]')) return false
      if (el.closest('img,canvas,picture,video')) return true
      if (el.closest('a')) return false
      for (let n: Element | null = el; n && n !== document.body; n = n.parentElement) if (getComputedStyle(n).backgroundImage.includes('url(')) return true
      return false
    }
    const stop = (e: Event) => { if (isArt(e.target)) e.preventDefault() }
    document.addEventListener('contextmenu', stop)
    document.addEventListener('dragstart', stop)
    return () => { document.removeEventListener('contextmenu', stop); document.removeEventListener('dragstart', stop) }
  }, [])
  return null
}
