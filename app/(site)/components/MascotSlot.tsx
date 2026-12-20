'use client'
import { useEffect, useRef, type CSSProperties, type ReactNode, type Ref } from 'react'
import { registerSlot } from '../mascot/registry'
import { useMockupMode } from '../lib/useMockupMode'

type Props = {
  id: string
  w: number
  h: number
  caption?: string
  label?: ReactNode
  className?: string
  style?: CSSProperties
  bodyRef?: Ref<HTMLDivElement>
  captionRef?: Ref<HTMLDivElement>
  /** 3D framing: full body (default) or a bust close-up cropped by the slot. */
  shot?: 'full' | 'bust' | 'face' | 'legs' | 'glass'
  /** Soft edge: the canvas mask fades out toward this side, so a bust crop never shows a hard cut. */
  fade?: 'bottom' | 'left' | 'right' | 'top'
  /** Eligible only while the page is locked (gate, loader): draws above them. */
  intro?: boolean
  /** A gag slot: wins the stage's pick while it is not data-away and in view. */
  overlay?: boolean
  /** Drawn by her twin (a second her) instead of her: she stays where she is. */
  twin?: boolean
  /** Starts out of the stage's pick (the owner removes data-away when it wants her). */
  away?: boolean
  /** Another published model (public/mascot/<slug>) instead of hers: the stage swaps to it while she is drawn here. */
  model?: string
  /** The canvas is drawn INSIDE this slot (rides the page's compositor scroll) instead of on the fixed layer one frame behind it: no jitter on a scrolling page. */
  host?: boolean
  /** The slot's own element, for sections that move her in and out. */
  slotRef?: { current: HTMLElement | null }
}

/** Dashed capsule standing in for the 3D mascot. The .act caption only shows with ?mockup. */
export default function MascotSlot({ id, w, h, caption, label = '3D mascot', className, style, bodyRef, captionRef, shot, fade, intro, overlay, twin, away, model, host, slotRef }: Props) {
  const mockup = useMockupMode()
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => (root.current ? registerSlot(id, root.current) : undefined), [id])
  return (
    <div ref={(n) => { root.current = n; if (slotRef) slotRef.current = n }} id={id} className={className ? `m ${className}` : 'm'} data-shot={shot} data-fade={fade} data-intro={intro ? '' : undefined} data-overlay={overlay ? '' : undefined} data-twin={twin ? '' : undefined} data-away={away ? '' : undefined} data-model={model} data-host={host ? '' : undefined} data-mock={mockup ? '' : undefined} style={{ '--w': `${w}px`, '--h': `${h}px`, ...style } as CSSProperties}>
      <div className="body" ref={bodyRef}>{label}</div>
      {mockup && <div className="act" id={`${id}a`} ref={captionRef}>{caption ?? '…'}</div>}
    </div>
  )
}
