'use client'
import { useState, type CSSProperties, type KeyboardEvent } from 'react'
import { FAMILY, type Personality } from '../content/family'
import Chibi from './Chibi'
import '../styles/sections/avatars.css'

/** Which box the chibi lives in: lie/peek on the photo grid, the rest on the info box. */
const ON_PHOTOS: Personality[] = ['lie', 'peek']

/** Tiles in the sheet grid; the rest of her gallery lives in the manifest. */
const SHOWN = 6

export default function Family() {
  const [sel, setSel] = useState<number | null>(null)
  const open = sel !== null

  const pick = (i: number) => {
    if (!open) setSel(i)
  }
  const key = (e: KeyboardEvent, i: number) => {
    if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault()
      pick(i)
    }
  }

  return (
    <section id="avatars" className={open ? 'open' : undefined}>
      <span className="label glass">the family</span>
      {FAMILY.map((m, i) => {
        const n = i + 1
        const chibi = <Chibi name={m.name} personality={m.personality} />
        const tag = (
          <span className="cbtag">
            <b>mini {m.name}</b> · {m.habit} · <i>(3D chibi, click her)</i>
          </span>
        )
        const onPhotos = ON_PHOTOS.includes(m.personality)
        return (
          <div
            key={m.name}
            className={sel === i ? 'fc sel' : 'fc'}
            style={{ '--c': `var(--${m.color === 'rose' ? 'rose' : 'fam-' + m.color})` } as CSSProperties}
            onClick={() => pick(i)}
            onKeyDown={(e) => key(e, i)}
            role={open ? undefined : 'button'}
            tabIndex={open ? -1 : 0}
          >
            <span className="big">0{n}</span>
            <span className="nm">{m.name}</span>
            <span className="no">No.0{n}</span>
            <div className="who">
              <div className="cap3">
                3D model
                <br />
                {m.name}
              </div>
            </div>
            <div className="sheet" aria-hidden={sel !== i} inert={sel !== i}>
              <button
                className="x glass"
                onClick={(e) => {
                  e.stopPropagation()
                  setSel(null)
                }}
              >
                close ✕
              </button>
              <h3 aria-level={2}>{m.name}</h3>
              <div className="info glass">
                <dl>
                  <dt>Height</dt>
                  <dd>{m.height}</dd>
                  <dt>Age</dt>
                  <dd>{m.age}</dd>
                  <dt>Likes</dt>
                  <dd>{m.likes}</dd>
                </dl>
                <p>{m.story}</p>
                {!onPhotos && chibi}
              </div>
              <div className="ph">
                {m.photos.slice(0, SHOWN).map((p) => (
                  <i key={p.src}>
                    <img src={p.src} width={p.w} height={p.h} alt="" loading="lazy" decoding="async" draggable={false} />
                  </i>
                ))}
                {onPhotos && chibi}
                {tag}
              </div>
            </div>
          </div>
        )
      })}
    </section>
  )
}
