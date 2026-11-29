'use client'
// The unwrapping picker: a popup with a grid of every way a reward can be wrapped (more will be added: append to WRAPS).
// Each tile has a small gear in its corner that opens that item's own settings (colours, pattern, label...).
// The settings travel with the code (gift*/scratch* fields on the code, which /api/redeem already returns and the site popup reads).
import { useState, type ReactNode } from 'react'
import Modal from '../ui/Modal'
import type { GiftPattern, ScratchDifficulty } from '@/app/lib/codes'
import { GAME_IDS, GAME_INFO, type GameId } from '@/app/lib/games'

export type WrapId = 'none' | 'gift-modern' | 'gift-legacy' | 'scratch-lottery' | 'scratch-classic' | `game-${GameId}` | 'game-random'
export type WrapCfg = {
  boxColor: string; ribbonColor: string; pattern: GiftPattern; patternColor: string
  cardColor: string; accentColor: string; textColor: string; label: string; difficulty: ScratchDifficulty
}
export type WrapCfgs = Record<WrapId, WrapCfg>

export const DEFAULT_CFG: WrapCfg = {
  boxColor: '#c41428', ribbonColor: '#fef0f4', pattern: 'none', patternColor: '#ffffff',
  cardColor: '#2a1a2e', accentColor: '#c41428', textColor: '#fef0f4', label: '', difficulty: 'normal',
}
export const defaultCfgs = (): WrapCfgs => {
  const o = {
    none: { ...DEFAULT_CFG }, 'gift-modern': { ...DEFAULT_CFG }, 'gift-legacy': { ...DEFAULT_CFG, boxColor: '#8a5a2b', ribbonColor: '#f5d27a' },
    'scratch-lottery': { ...DEFAULT_CFG }, 'scratch-classic': { ...DEFAULT_CFG, cardColor: '#9aa0a6', textColor: '#1b1b1b', accentColor: '#c41428' },
    'game-random': { ...DEFAULT_CFG },
  } as WrapCfgs
  for (const g of GAME_IDS) o[`game-${g}`] = { ...DEFAULT_CFG }
  return o
}

type Kind = 'plain' | 'gift' | 'scratch' | 'game'
export const WRAPS: { id: WrapId; kind: Kind; label: string; hint: string }[] = [
  { id: 'gift-modern', kind: 'gift', label: 'gift box', hint: 'they open it' },
  { id: 'gift-legacy', kind: 'gift', label: 'old gift box', hint: 'the first look' },
  { id: 'scratch-lottery', kind: 'scratch', label: 'lottery ticket', hint: 'they scratch it' },
  { id: 'scratch-classic', kind: 'scratch', label: 'scratch card', hint: 'plain silver card' },
  { id: 'none', kind: 'plain', label: 'plain', hint: 'straight to the reward' },
  // the minigames: they only stage the reveal, the prize is fixed by the code and can never be lost
  { id: 'game-random', kind: 'game', label: 'surprise me', hint: 'one of the games, picked when they redeem' },
  ...GAME_IDS.map((g) => ({ id: `game-${g}` as WrapId, kind: 'game' as Kind, label: GAME_INFO[g].label, hint: GAME_INFO[g].hint })),
]
export const wrapOf = (id: WrapId) => WRAPS.find((w) => w.id === id) ?? WRAPS[WRAPS.length - 1]

const PATTERNS: GiftPattern[] = ['none', 'dots', 'stripes', 'stars', 'hearts', 'checks', 'diamonds', 'waves', 'zigzag']
const DIFFS: { v: ScratchDifficulty; label: string }[] = [{ v: 'easy', label: 'easy' }, { v: 'normal', label: 'normal' }, { v: 'hard', label: 'hard' }, { v: 'very_hard', label: 'very hard' }]
const isHex = (s: string) => /^#[0-9a-f]{6}$/i.test(s)

/** the fields a code stores for a chosen wrap (what POST /api/admin/codes takes) */
export function wrapFields(id: WrapId, c: WrapCfg): Record<string, unknown> {
  const w = wrapOf(id)
  if (w.kind === 'game') return { game: id === 'game-random' ? 'random' : id.slice(5), giftAnimation: false, scratchCard: false }
  if (w.kind === 'gift') return { game: 'classic', giftAnimation: true, giftStyle: id === 'gift-legacy' ? 'legacy' : 'modern', giftBoxColor: c.boxColor, giftRibbonColor: c.ribbonColor, giftPattern: c.pattern, giftPatternColor: c.patternColor }
  if (w.kind === 'scratch') return { game: 'classic', scratchCard: true, scratchStyle: id === 'scratch-classic' ? 'classic' : 'lottery', scratchCardColor: c.cardColor, scratchAccentColor: c.accentColor, scratchTextColor: c.textColor, scratchCardLabel: c.label.trim() || undefined, scratchDifficulty: c.difficulty }
  return { game: 'classic' }
}

/** a small drawing per game, in the site palette */
const ICONS: Record<GameId | 'random', ReactNode> = {
  pachinko: <><path d="M10 56V26a22 22 0 0 1 44 0v30z" fill="#0e0209" stroke="#a10f22" strokeWidth="3" /><g fill="#f0a0b8"><circle cx="24" cy="26" r="2.4" /><circle cx="40" cy="26" r="2.4" /><circle cx="32" cy="36" r="2.4" /><circle cx="20" cy="44" r="2.4" /><circle cx="44" cy="44" r="2.4" /></g><circle cx="32" cy="15" r="5" fill="#fde8ef" /></>,
  claw: <><rect x="8" y="8" width="48" height="48" rx="7" fill="#0e0209" stroke="#a10f22" strokeWidth="3" /><path d="M32 10v20m-9 6c0-5 4-6 9-6s9 1 9 6M23 36l3 7m15-7l-3 7" fill="none" stroke="#f0a0b8" strokeWidth="3.2" strokeLinecap="round" /><circle cx="18" cy="49" r="4" fill="#c41428" /><circle cx="46" cy="49" r="4" fill="#fde8ef" /></>,
  scratch: <><rect x="12" y="6" width="40" height="52" rx="6" fill="#c41428" /><rect x="17" y="20" width="30" height="28" rx="4" fill="#d9c2cb" /><path d="M20 44l10-14m-3 16l12-17" stroke="#5c1028" strokeWidth="4" strokeLinecap="round" /><circle cx="22" cy="13" r="2.5" fill="#fde8ef" /></>,
  gacha: <><circle cx="32" cy="24" r="18" fill="rgba(253,232,239,.18)" stroke="#f0a0b8" strokeWidth="3" /><circle cx="26" cy="22" r="5" fill="#c41428" /><circle cx="37" cy="26" r="5" fill="#f0a0b8" /><rect x="12" y="42" width="40" height="16" rx="5" fill="#c41428" /><circle cx="40" cy="50" r="4" fill="#fde8ef" /></>,
  gift: <><rect x="12" y="28" width="40" height="28" rx="4" fill="#c41428" /><rect x="8" y="20" width="48" height="12" rx="4" fill="#a10f22" /><rect x="29" y="20" width="6" height="36" fill="#f0a0b8" /><path d="M32 20c-10-12-18-2-8 0m8 0c10-12 18-2 8 0" fill="none" stroke="#f0a0b8" strokeWidth="4" strokeLinecap="round" /></>,
  safe: <><rect x="8" y="8" width="48" height="48" rx="6" fill="#a10f22" /><circle cx="32" cy="32" r="15" fill="#0c0010" stroke="#f0a0b8" strokeWidth="3" /><path d="M32 32l7-7" stroke="#fde8ef" strokeWidth="3.4" strokeLinecap="round" /><circle cx="32" cy="32" r="3" fill="#f0a0b8" /></>,
  fish: <><rect x="6" y="34" width="52" height="22" rx="6" fill="#2a0d2e" /><path d="M10 40q6-5 11 0t11 0 11 0 11 0" fill="none" stroke="#f0a0b8" strokeWidth="2.5" /><path d="M52 6L36 30" stroke="#fde8ef" strokeWidth="3" strokeLinecap="round" /><circle cx="36" cy="36" r="5" fill="#c41428" /></>,
  slots: <><rect x="6" y="14" width="52" height="36" rx="7" fill="#c41428" /><g fill="#fde8ef"><rect x="11" y="20" width="13" height="24" rx="3" /><rect x="25.5" y="20" width="13" height="24" rx="3" /><rect x="40" y="20" width="13" height="24" rx="3" /></g><g fill="#c41428"><circle cx="17.5" cy="32" r="4" /><circle cx="32" cy="32" r="4" /><circle cx="46.5" cy="32" r="4" /></g></>,
  fireworks: <><rect x="6" y="6" width="52" height="52" rx="8" fill="#1c0616" /><g stroke="#f0a0b8" strokeWidth="3" strokeLinecap="round"><path d="M32 14v8M32 38v8M16 30h8M40 30h8M21 19l5 5M38 36l5 5M43 19l-5 5M26 36l-5 5" /></g><circle cx="32" cy="30" r="3.4" fill="#fde8ef" /><rect x="30" y="50" width="4" height="8" fill="#c41428" /></>,
  sling: <><path d="M32 58V38M32 38L18 14M32 38l14-24" fill="none" stroke="#e48aa0" strokeWidth="6" strokeLinecap="round" /><path d="M18 14q14 16 28 0" fill="none" stroke="#fde8ef" strokeWidth="2.5" /><circle cx="32" cy="28" r="5" fill="#c41428" /></>,
  tower: <><rect x="14" y="44" width="36" height="11" rx="2" fill="#f0a0b8" /><rect x="18" y="33" width="36" height="11" rx="2" fill="#e48aa0" /><rect x="12" y="22" width="36" height="11" rx="2" fill="#f5b8c8" /><rect x="17" y="11" width="36" height="11" rx="2" fill="#ead2e6" /></>,
  random: <><rect x="10" y="10" width="44" height="44" rx="10" fill="#f0a0b8" /><text x="32" y="45" textAnchor="middle" fontSize="34" fontWeight="900" fill="#0c0010" fontFamily="var(--fd)">?</text></>,
}

export function Thumb({ id, cfg }: { id: WrapId; cfg: WrapCfg }) {
  const k = wrapOf(id).kind
  if (k === 'game') {
    return (
      <span className="wthumb game" aria-hidden="true">
        <svg viewBox="0 0 64 64" width="64" height="64">{ICONS[id === 'game-random' ? 'random' : (id.slice(5) as GameId)]}</svg>
      </span>
    )
  }
  if (k === 'gift') {
    return (
      <span className="wthumb gift" aria-hidden="true" style={{ ['--gb' as string]: cfg.boxColor, ['--gr' as string]: cfg.ribbonColor }}>
        <i className="lid" /><i className="body" /><i className="rv" /><i className="rh" />
        {cfg.pattern !== 'none' && <em style={{ color: cfg.patternColor }}>{cfg.pattern}</em>}
      </span>
    )
  }
  if (k === 'scratch') {
    return (
      <span className={'wthumb card ' + (id === 'scratch-classic' ? 'classic' : '')} aria-hidden="true" style={{ ['--cc' as string]: cfg.cardColor, ['--ca' as string]: cfg.accentColor, ['--ct' as string]: cfg.textColor }}>
        <b>{cfg.label.trim() || 'scratch me'}</b><i />
      </span>
    )
  }
  return <span className="wthumb plain" aria-hidden="true">→</span>
}

function Color({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label>{label}
      <span className="crow"><input type="color" value={isHex(value) ? value : '#000000'} onChange={(e) => onChange(e.target.value)} aria-label={label} />
        <input value={value} maxLength={7} onChange={(e) => onChange(e.target.value)} aria-label={`${label} (hex)`} /></span>
    </label>
  )
}

const GEAR = 'M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z'

export default function WrapPicker({ value, cfgs, onPick, onCfg, onClose }: {
  value: WrapId; cfgs: WrapCfgs; onPick: (id: WrapId) => void; onCfg: (id: WrapId, c: WrapCfg) => void; onClose: () => void
}) {
  const [edit, setEdit] = useState<WrapId | null>(null)
  const w = edit ? wrapOf(edit) : null
  const c = edit ? cfgs[edit] : null
  const set = (patch: Partial<WrapCfg>) => edit && c && onCfg(edit, { ...c, ...patch })

  return (
    <Modal title={w ? `customise · ${w.label}` : 'pick how it gets out'} onClose={edit ? () => setEdit(null) : onClose} wide>
      {!w || !c || !edit ? (
        <>
          <div className="wgrid" role="listbox" aria-label="wrappings">
            {WRAPS.map((x) => (
              <div key={x.id} className={'wtile' + (value === x.id ? ' on' : '')}>
                <button type="button" role="option" aria-selected={value === x.id} className="wmain" onClick={() => { onPick(x.id); onClose() }}>
                  <Thumb id={x.id} cfg={cfgs[x.id]} />
                  <b>{x.label}</b><small>{x.hint}</small>
                </button>
                {x.kind !== 'plain' && x.kind !== 'game' && (
                  <button type="button" className="wgear" aria-label={`customise ${x.label}`} title="customise" onClick={() => setEdit(x.id)}>
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2" /><path d={GEAR} /></svg>
                  </button>
                )}
              </div>
            ))}
          </div>
          <small className="dim">the games only stage the reveal: the prize is fixed by the code, nobody can lose it. the gear on a tile changes how that one looks.</small>
        </>
      ) : (
        <>
          <div className="wedit">
            <div className="wprev"><Thumb id={edit} cfg={c} /></div>
            <div className="wfields">
              {w.kind === 'gift' ? (
                <>
                  <Color label="box colour" value={c.boxColor} onChange={(v) => set({ boxColor: v })} />
                  <Color label="ribbon colour" value={c.ribbonColor} onChange={(v) => set({ ribbonColor: v })} />
                  <label>pattern<select value={c.pattern} onChange={(e) => set({ pattern: e.target.value as GiftPattern })}>{PATTERNS.map((p) => <option key={p} value={p}>{p}</option>)}</select></label>
                  {c.pattern !== 'none' && <Color label="pattern colour" value={c.patternColor} onChange={(v) => set({ patternColor: v })} />}
                </>
              ) : (
                <>
                  <label>text on the card<input maxLength={40} value={c.label} placeholder="scratch me" onChange={(e) => set({ label: e.target.value })} /></label>
                  <Color label="card colour" value={c.cardColor} onChange={(v) => set({ cardColor: v })} />
                  <Color label="accent colour" value={c.accentColor} onChange={(v) => set({ accentColor: v })} />
                  <Color label="text colour" value={c.textColor} onChange={(v) => set({ textColor: v })} />
                  <label>how hard to scratch<select value={c.difficulty} onChange={(e) => set({ difficulty: e.target.value as ScratchDifficulty })}>{DIFFS.map((d) => <option key={d.v} value={d.v}>{d.label}</option>)}</select></label>
                </>
              )}
            </div>
          </div>
          <div className="acts">
            <button type="button" className="pbtn ghost" onClick={() => onCfg(edit, defaultCfgs()[edit])}>reset</button>
            <button type="button" className="pbtn" onClick={() => { onPick(edit); onClose() }}>use this one</button>
            <button type="button" className="pbtn ghost" onClick={() => setEdit(null)}>back</button>
          </div>
        </>
      )}
    </Modal>
  )
}
