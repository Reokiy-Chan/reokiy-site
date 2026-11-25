'use client'
// The TOS page: one long read from the admin's markdown, with a binder index that follows you.
// The license is a section with its own anchor (#license); the send step's checkbox links here.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import MascotSlot from '../../../../(site)/components/MascotSlot'
import { Shell, setPose, say, type Pose } from '../kit'
import './tos.css'

// Draft copy: the owner writes the real text in the admin (markdown). Headings, lists, links and bold only.
const MD = `## who can order
- you're **18 or older**. no exceptions, no "almost".
- you have a discord account the bot can dm.
- one order in the works at a time. once it's delivered you can start the next one.

## paying
- **half up front**, the rest before delivery. paypal or ko-fi, the link shows up on your order.
- prices are in euros. the total on your order is the one that counts.
- "skip the line" moves you to the front of the queue. it doesn't make the work itself faster.

## changes
- photo sets and videos come with **two rounds of changes** after the preview. more rounds have a small price, shown before you say yes.
- an avatar edit is quoted after i look at the model. once you accept the quote, a new idea is a new order.

## delivery
- you get your files and a **redeem code** on your order page when the rest is paid.
- files stay on your order for 90 days. save them somewhere safe.

## cancelling and refunds
- you can cancel by yourself **before the deposit** is paid. nothing to explain.
- after that, ask in your order thread. if i haven't started, you get the deposit back.
- once the preview is out, there are no refunds. that's work already done.

## what i won't make
- anything involving minors or anyone who looks like one.
- real people who didn't agree to it.
- i can say no to any request, and i'll tell you why when i can.

## license
the tier you pick on an avatar edit is written on your order. photos and videos are always **personal** unless we agree otherwise.
- **personal**: wear it and enjoy it. no redistribution, no reselling the files.
- **creator**: everything in personal, plus streams, content and paid content.
- **commercial**: anything except reselling or sharing the files themselves.
- every tier: credit me where you can, like "edit by [reokiy](https://reokiy.com)".

## privacy
- i keep your discord name, your order and its files. nothing else, and nothing is sold.
- ask in the thread and i delete your order once it's closed.`

// One mascot beat per section: she reads along with you.
const BEATS: Record<string, [Pose, string]> = {
  'who-can-order': ['readTag', 'the boring part ♡'],
  paying: ['reachRow', 'half now, half later'],
  changes: ['staple', 'two rounds, on me'],
  delivery: ['leanSign', 'save your files!'],
  'cancelling-and-refunds': ['readTag', 'fair is fair'],
  'what-i-wont-make': ['dozeCounter', 'nope. not that.'],
  license: ['staple', 'this one matters'],
  privacy: ['leanSign', 'you read it all?? ♡'],
}

const slug = (s: string) => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

// Inline: **bold** and [text](url). Nothing else, on purpose.
function inline(s: string): ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g).map((p, i) => {
    if (p.startsWith('**')) return <strong key={i}>{p.slice(2, -2)}</strong>
    const m = p.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
    if (m) return <a key={i} href={/^https?:\/\//.test(m[2]) || m[2].startsWith('#') ? m[2] : '#'}>{m[1]}</a>
    return p
  })
}

type Sec = { id: string; title: string; body: ReactNode[] }
function parse(md: string): Sec[] {
  const out: Sec[] = []
  let list: ReactNode[] = []
  const flush = () => { if (list.length && out.length) { out.at(-1)!.body.push(<ul key={out.at(-1)!.body.length}>{list}</ul>); list = [] } }
  for (const line of md.split('\n')) {
    if (line.startsWith('## ')) { flush(); const t = line.slice(3).trim(); out.push({ id: slug(t), title: t, body: [] }); continue }
    if (!out.length) continue
    // "**name**: text" items read as a label plus text, so the colon goes (tier cards show the name on its own line)
    if (line.startsWith('- ')) { list.push(<li key={list.length}>{inline(line.slice(2).replace(/^(\*\*[^*]+\*\*):\s*/, '$1 '))}</li>); continue }
    flush()
    if (line.trim()) out.at(-1)!.body.push(<p key={out.at(-1)!.body.length}>{inline(line)}</p>)
  }
  flush()
  return out
}

export default function Tos() {
  const secs = useMemo(() => parse(MD), [])
  const [on, setOn] = useState(secs[0].id)
  const [read, setRead] = useState<Set<string>>(new Set())
  const [fromOrder, setFromOrder] = useState(false)
  const art = useRef<HTMLElement>(null)

  useEffect(() => { setFromOrder(location.search.includes('from=order')) }, [])

  // the section crossing the reading line is the active one; passing it marks it read
  useEffect(() => {
    const hs = [...(art.current?.querySelectorAll('section') ?? [])]
    // active = the last section whose top passed the reading line (35%);
    // read = its top came up past two thirds of the screen, even if you jumped over it
    let raf = 0
    const mark = () => {
      raf = 0
      const tops = hs.map((h) => h.getBoundingClientRect().top)
      const ids = hs.filter((_, i) => tops[i] < innerHeight * 0.66).map((h) => h.id)
      const cur = hs.filter((_, i) => tops[i] < innerHeight * 0.35).at(-1) ?? hs[0]
      if (cur) setOn(cur.id)
      setRead((r) => (ids.every((id) => r.has(id)) ? r : new Set([...r, ...ids])))
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(mark) }
    addEventListener('scroll', onScroll, { passive: true })
    mark()
    return () => { removeEventListener('scroll', onScroll); cancelAnimationFrame(raf) }
  }, [])

  useEffect(() => { const b = BEATS[on]; if (b) { setPose(b[0]); say(b[1]) } }, [on])

  const done = read.size === secs.length
  const pct = Math.round((read.size / secs.length) * 100)

  return (
    <Shell name="tos">
      <header className="thead">
        <span className="kick">the small print, made big</span>
        <h1 className="sh2">the rules</h1>
        <p>read it once and order calmly. it&apos;s short, i promise. last updated nov 25.</p>
      </header>

      <div className="tbody">
        <nav className="binder" aria-label="sections">
          <ol>
            {secs.map((s, i) => (
              <li key={s.id} className={`${on === s.id ? 'on' : ''} ${read.has(s.id) ? 'read' : ''}`}>
                <a href={`#${s.id}`}><i>{String(i + 1).padStart(2, '0')}</i>{s.title}</a>
              </li>
            ))}
          </ol>
          <div className="meter" aria-label={`${pct}% read`}><b style={{ width: `${pct}%` }} /><small>{done ? 'all read ♡' : `${pct}% read`}</small></div>
        </nav>

        <article ref={art} className="md">
          {secs.map((s, i) => (
            <section key={s.id} id={s.id} className={s.id === 'license' ? 'lic' : ''}>
              <h2><a href={`#${s.id}`} aria-label={`link to ${s.title}`}>{String(i + 1).padStart(2, '0')}</a>{s.title}</h2>
              {s.body}
            </section>
          ))}
          <div className={`stamp ${done ? 'in' : ''}`} aria-hidden={!done}>read &amp; understood</div>
        </article>

        <aside className="reader"><MascotSlot id="cs-tos" w={240} h={340} shot="full" className="tm" /></aside>
      </div>

      {fromOrder && <a className="btnp back" href="/lab/commissions/studio">back to your order →</a>}

      <div className="tsim">
        <span>mockup</span>
        <button onClick={() => setFromOrder((f) => !f)} className={fromOrder ? 'on' : ''}>came from the send step</button>
        <button onClick={() => document.getElementById('license')?.scrollIntoView({ behavior: 'smooth' })}>open #license</button>
      </div>
    </Shell>
  )
}
