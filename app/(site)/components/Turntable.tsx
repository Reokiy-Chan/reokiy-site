'use client'
import type { CSSProperties, PointerEventHandler, ReactNode, RefObject } from 'react'
import Visualizer, { RecordAura, type Spectrum } from './Visualizer'

export interface TurntableRefs {
  tt: RefObject<HTMLDivElement | null>
  beam: RefObject<HTMLDivElement | null>
  platter: RefObject<HTMLDivElement | null>
  disk: RefObject<HTMLDivElement | null>
  vinyl: RefObject<HTMLDivElement | null>
  vlabel: RefObject<HTMLDivElement | null>
  rider: RefObject<HTMLDivElement | null>
  tarm: RefObject<HTMLDivElement | null>
  rpm: RefObject<HTMLElement | null>
  tcur: RefObject<HTMLSpanElement | null>
  tdur: RefObject<HTMLSpanElement | null>
  tbar: RefObject<HTMLElement | null>
}

export type Scratch = {
  onPointerDown: PointerEventHandler<HTMLDivElement>
  onPointerMove: PointerEventHandler<HTMLDivElement>
  onPointerUp: PointerEventHandler<HTMLDivElement>
  onPointerCancel: PointerEventHandler<HTMLDivElement>
}

interface Props {
  refs: TurntableRefs
  spec: Spectrum
  title: string
  artist: string
  state: string
  playing: boolean
  vol: number
  onVol: (v: number) => void
  onToggle: () => void
  onNext: () => void
  scratch: Scratch
  /** Sits on the platter, above the grooves (the sleeping mascot's slot). */
  children?: ReactNode
}

/** Plinth, platter with vinyl + tonearm + the reactive ring, and the info panel (visualiser, progress, fader, buttons). */
export default function Turntable({ refs, spec, title, artist, state, playing, vol, onVol, onToggle, onNext, scratch, children }: Props) {
  return (
    <div className="tt" id="tt" ref={refs.tt}>
      <div className="beam" ref={refs.beam} aria-hidden="true" />
      <div className="plinth" />
      <div className="platter" id="platter" ref={refs.platter}>
        <RecordAura spec={spec} />
        <div className="spin" id="disk" ref={refs.disk} {...scratch}>
          <div className="vinyl" id="vinyl" ref={refs.vinyl}>
            <div className="label" id="vlabel" ref={refs.vlabel} />
          </div>
          <div className="rider" id="rider" ref={refs.rider} />
        </div>
        <i className="spindle" />
        {children}
        <div className="tarm" id="tarm" ref={refs.tarm}>
          <span className="cw" />
          <span className="rod" />
          <span className="head" />
          <span className="base" />
        </div>
      </div>
      <div className="info">
        <span className="np">
          <span className="eq">
            <i />
            <i />
            <i />
          </span>
          <span id="npstate" aria-live="polite">{state}</span>
        </span>
        <h3 id="ttitle">{title}</h3>
        <p id="tartist">{artist}</p>
        <Visualizer spec={spec} />
        <div className="prog">
          <span id="tcur" ref={refs.tcur}>0:00</span>
          <i>
            <b id="tbar" ref={refs.tbar} />
          </i>
          <span id="tdur" ref={refs.tdur}>0:00</span>
        </div>
        <div className="knobs">
          <span className="rpm">
            <b id="rpm" ref={refs.rpm}>33⅓</b> rpm
          </span>
          <label className="fader">
            <span>vol</span>
            <input type="range" min={0} max={1} step={0.01} value={vol} onChange={(e) => onVol(Number(e.currentTarget.value))} aria-label="volume" style={{ '--v': vol } as CSSProperties} />
          </label>
          <button id="nextbtn" type="button" onClick={onNext} aria-label="next record (backspin)" title="backspin to the next record">
            ⟲
          </button>
          <button id="playbtn" type="button" onClick={onToggle} aria-label={playing ? 'pause' : 'play'}>
            {playing ? '❚❚' : '▶'}
          </button>
        </div>
        <p className="hint">
          <span className="d">drag a sleeve onto the platter · flick the record back to skip</span>
          <span className="p">tap a sleeve to play · ↺ flips it</span>
        </p>
      </div>
    </div>
  )
}
