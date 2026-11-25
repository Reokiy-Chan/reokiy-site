'use client'
import type { ReactNode, RefObject } from 'react'
import Visualizer from './Visualizer'

export interface TurntableRefs {
  tt: RefObject<HTMLDivElement | null>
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

interface Props {
  refs: TurntableRefs
  an: RefObject<AnalyserNode | null>
  title: string
  artist: string
  state: string
  playing: boolean
  disabled: boolean
  onToggle: () => void
  /** Sits on the platter, above the grooves (the sleeping mascot's slot). */
  children?: ReactNode
}

/** Plinth, platter with vinyl + tonearm, and the info panel (visualiser, progress, play button). */
export default function Turntable({ refs, an, title, artist, state, playing, disabled, onToggle, children }: Props) {
  return (
    <div className="tt" id="tt" ref={refs.tt}>
      <div className="plinth" />
      <div className="platter" id="platter">
        <div className="spin" id="disk" ref={refs.disk}>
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
          <span id="npstate">{state}</span>
        </span>
        <h3 id="ttitle">{title}</h3>
        <p id="tartist">{artist}</p>
        <Visualizer an={an} />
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
          <button id="playbtn" type="button" disabled={disabled} onClick={onToggle} aria-label={playing ? 'pause' : 'play'}>
            {playing ? '❚❚' : '▶'}
          </button>
        </div>
      </div>
    </div>
  )
}
