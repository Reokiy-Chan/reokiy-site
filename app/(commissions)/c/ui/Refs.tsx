'use client'
// References: a drop zone that reacts, uploads you can watch, tiles you can reorder and toss away.
// Same limits as the server (/api/c/refs): 8 images, jpg / png / webp, 4 MB each (bigger photos are shrunk here first).
import { useEffect, useRef, useState } from 'react'
import { UploadSimple, ClipboardText, LinkSimple, X, CaretLeft, CaretRight, Warning, ImageSquare } from '@phosphor-icons/react'

export const MAX_REFS = 8
const TYPES = ['image/jpeg', 'image/png', 'image/webp']
type Pending = { key: string; name: string; url: string; error?: string }
const isImgUrl = (s: string) => /^https?:\/\/\S+$/i.test(s.trim())

// the server takes 4 MB at most (the host stops a request at 4.5 MB): a bigger photo is shrunk to a jpeg here first
async function shrink(f: Blob): Promise<Blob> {
  if (f.size <= 3.5 * 1024 * 1024) return f
  try {
    const bmp = await createImageBitmap(f)
    const k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height))
    const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k)
    cv.getContext('2d')?.drawImage(bmp, 0, 0, cv.width, cv.height)
    return (await new Promise<Blob | null>((ok) => cv.toBlob(ok, 'image/jpeg', 0.85))) ?? f
  } catch { return f }
}

export default function Refs({ refs, readOnly, signedIn, demoSrc, onChange, onLink }: {
  refs: string[]
  readOnly?: boolean
  signedIn: boolean
  /** the walkthrough uses short fake ids: their picture */
  demoSrc: (i: number) => string
  onChange: (f: (refs: string[]) => string[]) => void
  /** a pasted link that is not an image we can fetch: it goes into the idea instead */
  onLink: (url: string) => void
}) {
  const [over, setOver] = useState(false)
  const [pending, setPending] = useState<Pending[]>([])
  const [leaving, setLeaving] = useState<string[]>([])
  const [msg, setMsg] = useState('')
  const [link, setLink] = useState('')
  const [dragFrom, setDragFrom] = useState<number | null>(null)
  const depth = useRef(0)
  const input = useRef<HTMLInputElement>(null)
  const zone = useRef<HTMLDivElement>(null)
  const can = !readOnly && signedIn
  const used = refs.length + pending.filter((p) => !p.error).length
  const full = used >= MAX_REFS

  const say = (m: string) => { setMsg(m); if (m) setTimeout(() => setMsg((x) => (x === m ? '' : x)), 5000) }

  const upload = async (files: Blob[], names: string[] = []) => {
    if (!can) return
    const room = MAX_REFS - used
    const list = files.filter((f, i) => {
      if (!TYPES.includes(f.type)) { say(`${names[i] ?? 'that file'}: jpg, png or webp only`); return false }
      return true
    })
    if (!list.length) return
    if (list.length > room) say(room ? `only ${room} more fit, the rest stayed out` : `that's ${MAX_REFS} already, remove one first`)
    zone.current?.animate([{ transform: 'scale(1.035)' }, { transform: 'scale(.985)' }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.34,1.56,.64,1)' })
    const take = list.slice(0, Math.max(0, room))
    const jobs = take.map((f, i) => ({ f, p: { key: `${Date.now()}-${i}-${Math.random()}`, name: names[i] ?? 'image', url: URL.createObjectURL(f) } as Pending }))
    setPending((p) => [...p, ...jobs.map((j) => j.p)])
    for (const { f, p } of jobs) {
      const body = new FormData(); body.append('file', await shrink(f), p.name)
      const r = await fetch('/api/c/refs', { method: 'POST', body }).then((x) => x.json()).catch(() => ({ error: 'could not upload, try again' }))
      if (r.id) {
        onChange((x) => (x.length >= MAX_REFS ? x : [...x, r.id]))
        setPending((q) => q.filter((y) => y.key !== p.key))
        URL.revokeObjectURL(p.url)
      } else {
        setPending((q) => q.map((y) => (y.key === p.key ? { ...y, error: r.error ?? 'could not upload' } : y)))
        setTimeout(() => { setPending((q) => q.filter((y) => y.key !== p.key)); URL.revokeObjectURL(p.url) }, 5000)
      }
    }
  }

  const remove = (id: string) => {
    if (readOnly) return
    setLeaving((l) => [...l, id])
    setTimeout(() => {
      onChange((x) => x.filter((y) => y !== id))
      setLeaving((l) => l.filter((y) => y !== id))
      void fetch(`/api/c/refs?id=${id}`, { method: 'DELETE' }).catch(() => {})
    }, 280)
  }
  const move = (from: number, to: number) => {
    if (readOnly || to < 0 || to >= refs.length || from === to) return
    onChange((x) => { const y = [...x]; const [it] = y.splice(from, 1); y.splice(to, 0, it); return y })
  }

  /** a pasted or typed link: an image we can read becomes a reference, anything else goes into the idea */
  const addLink = async (url: string) => {
    const u = url.trim()
    if (!isImgUrl(u)) { say('that does not look like a link'); return }
    setLink('')
    try {
      const r = await fetch(u, { mode: 'cors' })
      const b = await r.blob()
      if (r.ok && TYPES.includes(b.type)) { await upload([b], [u.split('/').pop() || 'image']); return }
    } catch {}
    onLink(u)
    say('added to your idea as a link, she’ll open it from there')
  }

  // paste anywhere while this step is open: images upload, links are added
  useEffect(() => {
    if (!can) return
    const on = (e: ClipboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT')) return
      const files = [...(e.clipboardData?.files ?? [])]
      if (files.length) { e.preventDefault(); void upload(files, files.map((f) => f.name)); return }
      const text = e.clipboardData?.getData('text') ?? ''
      if (isImgUrl(text)) { e.preventDefault(); void addLink(text) }
    }
    document.addEventListener('paste', on)
    return () => document.removeEventListener('paste', on)
  })

  const fromClipboard = async () => {
    try {
      const items = await navigator.clipboard.read()
      for (const it of items) {
        const type = it.types.find((t) => TYPES.includes(t) || t.startsWith('image/'))
        if (type) { const b = await it.getType(type); const png = TYPES.includes(b.type) ? b : await shrink(b); await upload([png], ['pasted image']); return }
      }
      const text = await navigator.clipboard.readText()
      if (text.trim()) { await addLink(text); return }
      say('your clipboard is empty')
    } catch { say('the browser said no. press ctrl+v (or cmd+v) instead') }
  }

  const isFiles = (e: React.DragEvent) => [...e.dataTransfer.types].includes('Files')
  const src = (r: string, i: number) => (r.length > 8 ? `/api/c/files/${r}` : demoSrc(i))

  return (
    <div className="refs2">
      <div className="refhead">
        <span className="kick">references</span>
        <span className="refslots" aria-label={`${refs.length} of ${MAX_REFS} used`}>
          {Array.from({ length: MAX_REFS }, (_, i) => <i key={i} className={i < refs.length ? 'on' : i < used ? 'up' : ''} />)}
        </span>
        <b key={refs.length}>{refs.length}<small>/{MAX_REFS}</small></b>
      </div>
      <div ref={zone} tabIndex={can && !full ? 0 : -1}
        className={`rdrop ${over ? 'over' : ''} ${refs.length || pending.length ? 'has' : ''} ${full ? 'full' : ''} ${can ? '' : 'off'}`}
        onClick={(e) => { if (can && !full && e.target === e.currentTarget) input.current?.click() }}
        onKeyDown={(e) => { if (can && !full && (e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); input.current?.click() } }}
        onDragEnter={(e) => { if (!can || !isFiles(e)) return; e.preventDefault(); depth.current++; setOver(true) }}
        onDragOver={(e) => { if (can && (isFiles(e) || dragFrom !== null)) e.preventDefault() }}
        onDragLeave={(e) => { if (!isFiles(e)) return; depth.current = Math.max(0, depth.current - 1); if (!depth.current) setOver(false) }}
        onDrop={(e) => {
          if (!isFiles(e)) return
          e.preventDefault(); depth.current = 0; setOver(false)
          const fs = [...e.dataTransfer.files]
          void upload(fs, fs.map((f) => f.name))
        }}
        aria-label={can ? `drop images here or press enter to choose · ${refs.length} of ${MAX_REFS}` : undefined}>
        {refs.map((r, i) => (
          <figure key={r} className={`rt ${leaving.includes(r) ? 'bye' : ''} ${dragFrom === i ? 'lift' : ''}`} style={{ '--r': `${(i % 2 ? 1 : -1) * (2 + (i % 3))}deg`, '--i': i } as React.CSSProperties}
            draggable={!readOnly} onDragStart={(e) => { setDragFrom(i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/x-ref', String(i)) }}
            onDragEnd={() => setDragFrom(null)}
            onDragOver={(e) => { if (dragFrom !== null) { e.preventDefault(); e.stopPropagation() } }}
            onDrop={(e) => { if (dragFrom === null) return; e.preventDefault(); e.stopPropagation(); move(dragFrom, i); setDragFrom(null) }}>
            <i style={{ backgroundImage: `url(${src(r, i)})` }} />
            <span className="rtn">{i + 1}</span>
            {!readOnly && (
              <span className="rtact">
                <button type="button" aria-label={`move reference ${i + 1} left`} disabled={i === 0} onClick={() => move(i, i - 1)}><CaretLeft weight="bold" /></button>
                <button type="button" aria-label={`remove reference ${i + 1}`} className="rm" onClick={() => remove(r)}><X weight="bold" /></button>
                <button type="button" aria-label={`move reference ${i + 1} right`} disabled={i === refs.length - 1} onClick={() => move(i, i + 1)}><CaretRight weight="bold" /></button>
              </span>
            )}
          </figure>
        ))}
        {pending.map((p) => (
          <figure key={p.key} className={`rt up ${p.error ? 'err' : ''}`} title={p.error}>
            <i style={{ backgroundImage: `url(${p.url})` }} />
            {p.error ? <span className="rterr"><Warning weight="fill" />{p.error}</span> : <span className="rtbar" aria-label="uploading"><em /></span>}
          </figure>
        ))}
        {!refs.length && !pending.length && (
          <span className="empty" aria-hidden={can ? true : undefined}>
            <ImageSquare weight="duotone" />
            {readOnly ? <b>no references</b> : !signedIn ? <><b>sign in with discord to add images</b><small>or paste image links in your idea</small></> : <><b>drop images here</b><small>or click, or paste · up to {MAX_REFS} · jpg, png, webp</small></>}
          </span>
        )}
        {(refs.length > 0 || pending.length > 0) && can && !full && <button type="button" className="more" onClick={() => input.current?.click()} aria-label="add more images"><UploadSimple weight="bold" /><small>add</small></button>}
        {over && <span className="overlay" aria-hidden="true"><UploadSimple weight="bold" /><b>{full ? 'it’s full, remove one first' : 'let go ♡'}</b></span>}
        {can && <input ref={input} type="file" accept={TYPES.join(',')} multiple hidden onChange={(e) => { const fs = [...(e.target.files ?? [])]; void upload(fs, fs.map((f) => f.name)); e.target.value = '' }} />}
      </div>
      {can && (
        <div className="refbar">
          <button type="button" onClick={() => void fromClipboard()} disabled={full}><ClipboardText weight="bold" />paste</button>
          <form className="reflink" onSubmit={(e) => { e.preventDefault(); void addLink(link) }}>
            <LinkSimple weight="bold" />
            <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="or paste a link (pinterest, x, an image…)" maxLength={500} />
            <button type="submit" disabled={!link.trim()}>add</button>
          </form>
        </div>
      )}
      {msg && <small className="err" role="status" key={msg}>{msg}</small>}
      <small className="note">{refs.length > 1 && !readOnly ? 'drag to reorder, the first one matters most · ' : ''}private. only you and her can see them.</small>
    </div>
  )
}
