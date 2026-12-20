'use client'
// The extras picker: compact tiles you can tap through fast, each with its own icon. Extras with a
// group (model options, sfw, nsfw) sit under a clear header with select all / clear; the rest (skip
// the line, the photo and video extras) come first without one. A sticky summary keeps the count and total.
import { useState, type ComponentType } from 'react'
import {
  Lightning, Waves, Waveform, BowlFood, Heart, IdentificationCard, Sticker, MaskHappy, Wind, PersonSimpleRun, Lightbulb, DropHalf,
  SpeakerSimpleHigh, Vibrate, Plugs, Plug, Popsicle, ToggleRight, Bone, ScanSmiley, TShirt, Aperture, Scissors, FolderOpen, Sparkle, Check, CaretDown,
  type IconProps,
} from '@phosphor-icons/react'
import { eur } from './links'

export type Extra = { id: string; label: string; priceCents: number; skipLine?: boolean; group?: string; note?: string }
type Icon = ComponentType<IconProps>
// one icon per complement, by id; then a word in the name, so one the owner adds later still gets something fitting
const BY_ID: Record<string, Icon> = {
  'skip-the-line': Lightning,
  marshmallow: Waves, // jiggle
  purupurupudding: BowlFood, // pudding
  nadesystem: Waveform, // headpat sounds
  pcs: SpeakerSimpleHigh, // sounds
  realkisssystem: Heart, // kiss
  nameplate: IdentificationCard,
  'custom-icons': Sticker,
  'dynamic-face-expression': MaskHappy,
  'physbone-hair-tuning': Wind,
  'gogo-loco': PersonSimpleRun,
  'pcss-lighting': Lightbulb,
  'skin-shading': DropHalf,
  vibrators: Vibrate,
  sps: Plugs,
  'wholesome-lollipop': Popsicle,
  // model options (the model step's priced multi, shown here as tiles)
  'opts:sps': Plug, 'opts:toggles-outfit-swap': ToggleRight, 'opts:physbones-tuning': Bone, 'opts:face-tracking': ScanSmiley,
  // photo and video
  'second-outfit': TShirt, 'raw-files': Aperture, 'a-second-cut': Scissors, 'project-files': FolderOpen,
}
const BY_WORD: [RegExp, Icon][] = [[/outfit|cloth|toggle/i, TShirt], [/file|raw/i, FolderOpen], [/cut|edit/i, Scissors], [/sound|audio/i, SpeakerSimpleHigh], [/light/i, Lightbulb], [/hair|physbone/i, Wind], [/face|express|track/i, MaskHappy], [/icon/i, Sticker]]
const iconOf = (e: Extra): Icon => BY_ID[e.id] ?? BY_WORD.find(([r]) => r.test(e.label))?.[1] ?? Sparkle
const GROUP_NAME: Record<string, [string, string]> = { opts: ['model options', 'built into your avatar'], sfw: ['sfw', 'the cute stuff'], nsfw: ['nsfw', 'after dark · 18+'] }
const price = (c: number) => (c === 0 ? 'free' : `+€${eur(c)}`)

export default function Extras({ extras, picked, readOnly, onChange }: { extras: Extra[]; picked: string[]; readOnly?: boolean; onChange: (ids: string[]) => void }) {
  const loose = extras.filter((e) => !e.group)
  const groups = [...new Set(extras.flatMap((e) => (e.group ? [e.group] : [])))]
  // the nsfw group starts folded into chips (prices stay visible); it opens by itself if something in it is picked
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const isOpen = (g: string) => open[g] ?? (g !== 'nsfw' || extras.some((e) => e.group === g && picked.includes(e.id)))
  const toggle = (id: string) => onChange(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id])
  const sum = (ids: string[]) => extras.filter((e) => ids.includes(e.id)).reduce((s, e) => s + e.priceCents, 0)
  const mine = picked.filter((id) => extras.some((e) => e.id === id))
  const total = sum(mine)

  const tile = (e: Extra, i: number) => {
    const on = picked.includes(e.id)
    const I = iconOf(e)
    return (
      <button key={e.id} type="button" disabled={readOnly} aria-pressed={on} className={`xp ${on ? 'on' : ''} ${e.skipLine ? 'skip' : ''}`} onClick={() => toggle(e.id)} style={{ '--i': i } as React.CSSProperties} title={e.note}>
        <span className="xpi"><I weight={on ? 'fill' : 'duotone'} /><span className="xpc" aria-hidden="true"><Check weight="bold" /></span></span>
        <span className="xpt"><b>{e.label}</b>{(e.note || e.skipLine) && <small>{e.note ?? 'you go first in line'}</small>}</span>
        <em className={e.priceCents === 0 ? 'free' : ''}>{price(e.priceCents)}</em>
      </button>
    )
  }

  return (
    <div className="xpick">
      <div className="xptot" aria-live="polite">
        <span className="kick">your extras</span>
        <span className="xpchips">
          {mine.length === 0 ? <small>none yet, tap to add</small> : groups.concat(loose.length ? [''] : []).map((g) => {
            const c = extras.filter((e) => (e.group ?? '') === g && picked.includes(e.id)).length
            return c ? <small key={g || 'loose'} className={`g-${g || 'loose'}`}>{c} {g ? (GROUP_NAME[g]?.[0] ?? g) : 'basics'}</small> : null
          })}
        </span>
        <b key={total}>{total ? `+€${eur(total)}` : '€0'}</b>
      </div>
      {loose.length > 0 && <div className="xpgrid loose">{loose.map(tile)}</div>}
      {groups.map((g) => {
        const items = extras.filter((e) => e.group === g)
        const ids = items.map((e) => e.id)
        const got = ids.filter((id) => picked.includes(id))
        const [name, sub] = GROUP_NAME[g] ?? [g, '']
        const folded = !isOpen(g)
        return (
          <div role="group" key={g} className={`xpgroup g-${g} ${folded ? 'folded' : ''}`} aria-label={`${name} extras`}>
            <header>
              <button type="button" className="xpfold" aria-expanded={!folded} onClick={() => setOpen((o) => ({ ...o, [g]: folded }))}>
                <CaretDown weight="bold" />
                <b>{name}</b>{sub && <small>{sub}</small>}
              </button>
              <span className="xpcount" key={got.length}>{got.length}/{items.length}{got.length ? ` · +€${eur(sum(got))}` : ''}</span>
              {!readOnly && (
                <span className="xpbulk">
                  <button type="button" disabled={got.length === items.length} onClick={() => onChange([...picked, ...ids.filter((id) => !picked.includes(id))])}>select all</button>
                  <button type="button" disabled={!got.length} onClick={() => onChange(picked.filter((id) => !ids.includes(id)))}>clear</button>
                </span>
              )}
            </header>
            <div className="xpgrid">{items.map(tile)}</div>
          </div>
        )
      })}
    </div>
  )
}
