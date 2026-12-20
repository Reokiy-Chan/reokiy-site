'use client'
import { useEffect, useRef, useState } from 'react'
import { COLLABORATORS, KINDS, KIND_PLURAL, type Collaborator } from '../content/collabs'
import { BOARD_SIZE, mountCollabs } from '../lib/sections/collabs'
import { useMockupMode } from '../lib/useMockupMode'
import { useSectionIn } from '../lib/useSectionIn'
import { useUnpinned } from '../lib/useUnpinned'
import MascotSlot from './MascotSlot'
import '../styles/sections/collabs.css'

/** #collabs · the string board: her photo in the middle, her friends tied to it with red string. Kept quiet on purpose. */
export default function Collabs() {
  const root = useRef<HTMLElement>(null)
  const mockup = useMockupMode()
  // the board needs a wide screen and motion; below 768px and for reduced motion it is a polaroid list
  const narrow = useUnpinned()
  useSectionIn(root)
  // The list comes from the admin (public read-only route); the sample list is the fallback when nothing is saved or the request fails.
  // Nothing is drawn or mounted until it is known, so the sample names never flash.
  const [people, setPeople] = useState<Collaborator[] | null>(null)
  useEffect(() => {
    const ac = new AbortController()
    const timer = setTimeout(() => ac.abort(), 4000)
    fetch('/api/collabs', { signal: ac.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { collabs?: Collaborator[] } | null) => setPeople(Array.isArray(d?.collabs) && d.collabs.length ? d.collabs : COLLABORATORS))
      .catch(() => setPeople(COLLABORATORS))
      .finally(() => clearTimeout(timer))
    return () => { clearTimeout(timer); ac.abort() }
  }, [])
  const all = people ?? []
  const more = Math.max(0, all.length - BOARD_SIZE)

  useEffect(() => {
    const el = root.current
    if (!el || narrow || !people) return
    return mountCollabs(el, people)
  }, [narrow, people])

  return (
    <section id="collabs" ref={root} aria-label="collabs: everyone she has worked with">
      {!narrow && (
        <div className="scene">
          <div className="floorband" />
          <div className="stage">
            <div className="abs board"><div className="cork" /></div>
            <div className="abs titlecard">
              <div className="kick">who she&apos;s tied to</div>
              <h2 aria-label="collabs">{[...'collabs'].map((c, i) => <span className="ch" key={i} aria-hidden="true" style={{ ['--i' as string]: i }}>{c}</span>)}</h2>
              <p><b>{all.length} friends</b> · hover one ♡</p>
            </div>
            <div className="abs hub" role="button" tabIndex={0} aria-label="reokiy. click to tug every string">
              <div className="fr"><div className="ph"><img alt="" src="/images/logo-1024.webp" /></div><b>reokiy</b></div>
            </div>
            <div className="pols" />
            <svg className="strings" aria-hidden="true" />
            <div className="pins" />
            <div className="abs ledge" />
            <button type="button" className="abs ctl idx">{more ? `+${more} more` : 'everyone'}</button>
            <button type="button" className="abs ctl alt tug" aria-label="tug every string">tug ♡</button>
            <MascotSlot id="cm" w={96} h={196} label={<>3D<br />mascot</>} shot="full" />
            <button type="button" className="abs herhit" aria-label="poke her" />
            {mockup && <div className="abs say"><em>pose</em><span /></div>}
            <div className="abs note" role="dialog" aria-label="collaborator note" />
            <div className="abs drawer" aria-hidden="true">
              <div className="hd"><h3>everyone</h3><button type="button">close</button></div>
              <div className="cols">
                {KINDS.map((k) => (
                  <div className="col" key={k}>
                    <h4>{KIND_PLURAL[k]}</h4>
                    {all.map((c, i) => c.kind !== k ? null : (
                      <div className="row" data-i={i} key={i}>
                        <b>{c.name}</b>
                        <div className="ls">{c.links.map((l) => (l.href && l.href !== '#' ? <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer">{l.label} ↗</a> : <span key={l.label}>{l.label}</span>))}</div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
      <div className="mlist">
        <p className="kick">who she&apos;s tied to</p>
        <h2>collabs</h2>
        <ul>
          {all.map((c, i) => (
            <li key={i}>
              <img alt="" src={c.avatar} loading="lazy" decoding="async" />
              <b>{c.name}</b>
              <small>{c.kind}</small>
              {c.links.map((l) => (l.href && l.href !== '#' ? <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer">{l.label}</a> : <span key={l.label}>{l.label}</span>))}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
