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
}

/** Dashed capsule standing in for the 3D mascot. The .act caption only shows with ?mockup. */
export default function MascotSlot({ id, w, h, caption, label = '3D mascot', className, style, bodyRef, captionRef }: Props) {
  const mockup = useMockupMode()
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => (root.current ? registerSlot(id, root.current) : undefined), [id])
  return (
    <div ref={root} id={id} className={className ? `m ${className}` : 'm'} style={{ '--w': `${w}px`, '--h': `${h}px`, ...style } as CSSProperties}>
      <div className="body" ref={bodyRef}>{label}</div>
      {mockup && <div className="act" id={`${id}a`} ref={captionRef}>{caption ?? '…'}</div>}
    </div>
  )
}
