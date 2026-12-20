'use client'
// The "your idea" step. For a custom avatar it is a checklist of what she needs, written straight
// into the idea as "label: answer" lines, so nothing new is stored: a line with an answer ticks it.
import { useRef, type ComponentType } from 'react'
import { Eye, PaintBrush, Drop, Palette, PenNib, Sparkle, Smiley, TShirt, PawPrint, Check, ListPlus, Cube, type IconProps } from '@phosphor-icons/react'
import { LinkCard, URL_RE, sniff } from './links'
import { IDEA_REQUIRED, ideaAnswer as answer } from '../../../lib/commissions/price'

type Req = { keys: string[]; title: string; hint: string; icon: ComponentType<IconProps>; optional?: boolean }
// the order she reads them in; every key becomes a "key: " line
const AVATAR: Req[] = [
  { keys: ['eye color'], title: 'eye color', hint: 'the color you want + the booth link', icon: Eye },
  { keys: ['face makeup'], title: 'face makeup', hint: 'booth link', icon: PaintBrush },
  { keys: ['skin makeup'], title: 'skin makeup', hint: 'booth link. same as the face? leave it empty', icon: Drop, optional: true },
  { keys: ['hair'], title: 'hair color', hint: 'the color + the booth link', icon: Palette },
  { keys: ['tattoos'], title: 'tattoos', hint: 'booth link, and where if it isn’t obvious', icon: PenNib, optional: true },
  { keys: ['freckles'], title: 'freckles', hint: 'booth link', icon: Sparkle, optional: true },
  { keys: ['blendshapes'], title: 'blendshapes, face & body', hint: 'how you want them, if they should change, or “surprise me”', icon: Smiley },
  { keys: ['outfit 1', 'outfit 2', 'outfit 3', 'outfit 4'], title: 'outfits, up to 4', hint: 'booth link + color for each one', icon: TShirt },
  { keys: ['assets'], title: 'assets', hint: 'ears, piercings, horns, tails… booth links', icon: PawPrint, optional: true },
]
const PROMPTS = ['the mood', 'the pose', 'the place', 'time of day', 'what to avoid']
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const lineRe = (k: string) => new RegExp(`^[ \\t]*${esc(k)}[ \\t]*:[ \\t]*(.*)$`, 'im')
const isRequired = (r: Req) => r.keys.some((k) => IDEA_REQUIRED.includes(k))

export default function Idea({ idea, onChange, readOnly, avatar, boothy, base }: { idea: string; onChange: (v: string) => void; readOnly?: boolean; avatar: boolean; boothy: boolean; /** the base model link from the next step, if any */ base?: boolean }) {
  const ta = useRef<HTMLTextAreaElement>(null)
  const links = (idea.match(URL_RE) ?? []).slice(0, 20).map(sniff).filter((l) => l !== null)
  const MAX = 4000

  /** put the caret at the end of a "key:" line (reads the textarea itself, so it works right after a change) */
  const caret = (k: string) => requestAnimationFrame(() => {
    const el = ta.current
    if (!el) return
    const m = lineRe(k).exec(el.value)
    const at = m ? m.index + m[0].length : el.value.length
    el.focus(); el.setSelectionRange(at, at)
    const lh = parseFloat(getComputedStyle(el).lineHeight) || 22
    el.scrollTop = Math.max(0, el.value.slice(0, at).split('\n').length * lh - el.clientHeight / 2)
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  })
  /** jump to a line, adding it first when it is missing */
  const jump = (k: string) => {
    if (readOnly) return
    if (answer(idea, k) === null) onChange(`${idea.replace(/\s+$/, '')}${idea.trim() ? '\n' : ''}${k}: `)
    caret(k)
  }
  const template = () => {
    const missing = AVATAR.flatMap((r) => r.keys).filter((k) => answer(idea, k) === null)
    if (!missing.length) return
    onChange(`${idea.replace(/\s+$/, '')}${idea.trim() ? '\n\n' : ''}${missing.map((k) => `${k}: `).join('\n')}`)
    caret(missing[0])
  }

  const state = AVATAR.map((r) => {
    const got = r.keys.filter((k) => !!answer(idea, k))
    return { r, got, done: got.length > 0 }
  })
  const done = state.filter((s) => s.done).length
  const must = state.filter((s) => isRequired(s.r) && !s.done)

  return (
    <>
      <h4>{avatar ? 'what should she change?' : boothy ? 'what should change?' : 'tell me about it'}</h4>
      {avatar && (
        <div className="reqs">
          <div className="reqhead">
            <span className="kick">what she needs from you</span>
            <span className="reqbar" aria-hidden="true"><i style={{ width: `${(done / AVATAR.length) * 100}%` }} /></span>
            <small key={must.length} className={must.length ? 'miss' : 'good'}>{done}/{AVATAR.length} · {must.length ? `${must.map((s) => s.r.title).join(' and ')} to go on` : 'the must-haves are in ♡'}</small>
            {!readOnly && <button type="button" className="reqtpl" onClick={template} disabled={state.every((s) => s.r.keys.every((k) => answer(idea, k) !== null))}><ListPlus weight="bold" />write them all in</button>}
          </div>
          <ol className="reqlist">
            {state.map(({ r, got, done: ok }, i) => {
              const I = r.icon
              return (
                <li key={r.title} className={`${ok ? 'ok' : ''} ${isRequired(r) ? 'must' : ''} ${isRequired(r) && !ok ? 'need' : ''}`} style={{ '--i': i } as React.CSSProperties}>
                  <button type="button" disabled={readOnly} onClick={() => jump(r.keys.find((k) => !answer(idea, k)) ?? r.keys[0])}>
                    <span className="reqn">{ok ? <Check weight="bold" /> : i + 1}</span>
                    <I className="reqi" weight="duotone" />
                    <span className="reqt">
                      <b>{r.title}{r.optional && <em>if any</em>}{isRequired(r) && <em className="needed">{ok ? 'done' : 'needed'}</em>}</b>
                      <small>{r.hint}</small>
                      {r.keys.length > 1 && (
                        <span className="reqslots" aria-label={`${got.length} of ${r.keys.length} filled`}>
                          {r.keys.map((k, j) => <i key={k} className={got.includes(k) ? 'on' : ''}>{j + 1}</i>)}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
          <p className={`reqbase ${base ? 'ok' : ''}`}><Cube weight="duotone" /><span><b>base model</b> · needed too, the booth link goes in the next step{base ? ' · got it ♡' : ''}</span></p>
        </div>
      )}
      <label className="fld idea">
        <span>{avatar ? 'your list · one line each, tap an item above to jump to it' : boothy ? 'the changes, as a list is fine' : 'the mood, the pose, the story'}</span>
        <textarea ref={ta} readOnly={readOnly} value={idea} onChange={(e) => onChange(e.target.value)} rows={avatar ? 9 : 5} maxLength={MAX}
          placeholder={avatar ? 'eye color: pink, booth.pm/…\nface makeup: booth.pm/…\noutfit 1: booth.pm/… in black' : boothy ? 'swap the hoodie for the bunny outfit, add sps…' : 'a sunset on a rooftop, soft and a little sad…'} />
        <small className={`count ${idea.length > MAX * 0.9 ? 'near' : ''}`}>{idea.trim() ? `${idea.length} / ${MAX}` : avatar ? 'empty for now · “write them all in” gives you the list' : 'empty for now · a few words are enough to start'}</small>
      </label>
      {!avatar && !readOnly && (
        <div className="prompts" aria-label="things worth mentioning">
          <span className="kick">worth mentioning</span>
          {PROMPTS.map((p) => <button key={p} type="button" className={answer(idea, p) ? 'on' : ''} onClick={() => jump(p)}>{p}</button>)}
        </div>
      )}
      {links.length > 0 && (
        <div className="cards ilinks">
          {links.map((l, i) => <div key={i} className="ilink"><LinkCard l={l} />{l.kind === 'booth' && <small>{boothy ? 'goes to the model step' : 'outfit / props'}</small>}</div>)}
        </div>
      )}
    </>
  )
}
