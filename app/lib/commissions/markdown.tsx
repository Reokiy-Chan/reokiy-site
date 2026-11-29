// A tiny markdown renderer for the owner's texts (terms, model license). No dependency, on purpose:
// "## heading", "- list item", "**bold**" and "[text](link)". Nothing else is read, and nothing is ever written as html.
import type { ReactNode } from 'react'

export const slug = (s: string) => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** only http, https and #anchor links are links; anything else (javascript:, data:, relative) stays plain text */
const safe = (u: string) => /^https?:\/\//i.test(u) || /^#[\w-]*$/.test(u)

/** inline: **bold** and [text](url) */
export function inline(s: string): ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g).map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**') && p.length > 4) return <strong key={i}>{p.slice(2, -2)}</strong>
    const m = p.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
    if (m) {
      const url = m[2].trim()
      if (!safe(url)) return m[1]
      return url.startsWith('#') ? <a key={i} href={url}>{m[1]}</a> : <a key={i} href={url} target="_blank" rel="noopener noreferrer">{m[1]}</a>
    }
    return p
  })
}

export type Sec = { title: string; body: ReactNode[] }

/** sections from "## " headings. Text before the first heading becomes a section called `intro` (when given and not empty) */
export function parseMarkdown(md: string, intro?: string): Sec[] {
  const out: Sec[] = []
  let list: ReactNode[] = []
  const flush = () => { if (list.length && out.length) { out.at(-1)!.body.push(<ul key={out.at(-1)!.body.length}>{list}</ul>); list = [] } }
  for (const raw of md.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trimEnd()
    if (line.startsWith('## ')) { flush(); out.push({ title: line.slice(3).trim(), body: [] }); continue }
    if (!line.trim()) { if (!list.length) continue; flush(); continue }
    if (!out.length) { if (!intro) continue; out.push({ title: intro, body: [] }) }
    // "**name**: text" items read as a label plus text, so the colon goes (tier cards show the name on its own line)
    if (line.startsWith('- ')) { list.push(<li key={list.length}>{inline(line.slice(2).replace(/^(\*\*[^*]+\*\*):\s*/, '$1 '))}</li>); continue }
    flush()
    out.at(-1)!.body.push(<p key={out.at(-1)!.body.length}>{inline(line)}</p>)
  }
  flush()
  return out.filter((s) => s.title && s.body.length > 0)
}
