'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type * as THREE_T from 'three'

// Mocap studio (dev only). Raw Json2Anim takes dropped in public/anim are converted by the Unity watcher
// (tools/unity/MocapBake.cs) into public/anim/baked/<name>.json = per-bone WORLD rotation relative to the rest pose.
// Here the take is retargeted onto the site's mascot, edited with live preview (trim, loop, smooth, hips, feet, fingers)
// and saved to public/anim/ready/<name>.json.

import SpeedCurve, { SPEED_PRESETS } from './SpeedCurve'
import { ROUTES, type Framing } from '../../../(site)/mascot/director'
import { framingOf } from '../../../(site)/mascot/clips'
import { splitKey } from '../../../(site)/mascot/slotkey'
import Lugares from './Lugares'
import Fisica, { loadLabHair } from './Fisica'
import { ReviewBtn, Switch, CSS as FLAG_CSS, type FlagApi } from './Flagging'
import { emptyFlags, parseFlags, type Flags } from '../../../(site)/mascot/flags'
import NowPlaying from './NowPlaying'
import { isFg, ITEMS, SECTIONS, whereIs, type Sec, type Fire, type Msg } from './catalog'
import Timeline from './Timeline'
import Browser from './Browser'
import { useSize, Grip } from './useSize'
import { emptyLib, type Library } from './library'
import * as PoseLib from './pose'
import { GROUPS, inGroup, topo, baseAt, poseAt, poseOf, mirrorPose, writePose, addZone, holdKeys, ikCtx, ikLimb, ikLook, wristPos, gazePoint, loadPoses, storePoses, roundPose, seedPoses, type Group, type Pose, type Saved, type IkCtx } from './pose'
import { FPS, FINGER, solveTwoBone, solveLook, limbOf, bonePos, DEFAULT_EDIT, DEFAULT_LEGS, AUTO_LEGS, buildEdited, suggestFloor, legSeries, fixFingers, scaleFingers, repairDetachedFingers, diagnose, findLoop, isZero, mirrorName, keyAt, setKey, removeKey, moveKey, keyedBones, applyKeys, applyHipsPos, overTargets, effEdit, applyFixes, type Fix, type Keys, type BoneEdit, type Raw, type Edit, type Rest, type Issue, type Series } from './edit'
import { scanClip, CAT_ES, boneEs, type ScanResult, type Incident, type Cat } from './scan'
import { createGhost, DEFAULT_CMP, SIDE_X, type Cmp, type Ghost } from './ghost'

type Stage = 'ready' | 'baked'
/** Gizmo mode over the viewer: rotate the chosen bone, or drag the hand / foot (IK) or the gaze point. */
const LIMB_RE = /^(Left|Right)(Shoulder|UpperArm|LowerArm|Hand|UpperLeg|LowerLeg|Foot|Toes)$/
type GMode = 'rotate' | 'hand' | 'foot' | 'look' | 'hips'
type Clip = { name: string; url: string; stage: Stage; hash?: string; mtime?: number; secs?: number; frames?: number }
type RawTake = { name: string; folder: string; baked: boolean }
type Row = { name: string; before: Issue[]; after: Issue[] }
type Api = {
  loadUrl: (url: string, name: string) => Promise<void>
  loadBuffer: (buf: ArrayBuffer, name: string) => Promise<void>
  seek: (t: number) => void
  cam: (p: 'front' | 'side' | 'q3' | 'head' | 'legs') => void
  rebuild: () => void
  exportData: () => Raw | null
  review: (list: Clip[], save: boolean) => Promise<Row[]>
  preview: (on: boolean) => void
  findLoop: () => ReturnType<typeof findLoop> | null
  suggestFloor: () => number | null
  gizmo: (bone: string | null, mode?: GMode) => void
  pre: () => { q: Record<string, number[]>; frames: number } | null
  rest: () => Rest
  ikDrag: (mode: GMode, side: 'Left' | 'Right', f: number, target: [number, number, number]) => { clamped: boolean; end: number[] } | null
  scan: () => { before: ScanResult; after: ScanResult } | null
  compare: () => void
}
type Params = { playing: boolean; speed: number; loop: boolean; fingers: number; raw: boolean; before: boolean /* show the clip without the scanner's fixes */ }
type Info = { name: string; duration: number; frames: number; seam: string; seamMax: number; bones: string; editable: boolean }
export type Variant = { clip?: string; loop?: boolean; weight?: number; off?: boolean } & Framing
export type Slot = { mode: 'random' | 'cycle'; variants: Variant[]; shared?: boolean }
type Diag = { issues: Issue[]; series: Series | null }

const DEG = Math.PI / 180
const BONE_LIST = ['Hips', 'Spine', 'Chest', 'UpperChest', 'Neck', 'Head', 'LeftShoulder', 'RightShoulder', 'LeftUpperArm', 'RightUpperArm', 'LeftLowerArm', 'RightLowerArm', 'LeftHand', 'RightHand', 'LeftUpperLeg', 'RightUpperLeg', 'LeftLowerLeg', 'RightLowerLeg', 'LeftFoot', 'RightFoot', 'LeftToes', 'RightToes']
const BONE_ES: Record<string, string> = { Hips: 'Cadera', HipsPos: 'Cadera · posición (cm)', Spine: 'Columna', Chest: 'Pecho', UpperChest: 'Pecho alto', Neck: 'Cuello', Head: 'Cabeza', Shoulder: 'Hombro', UpperArm: 'Brazo', LowerArm: 'Antebrazo', Hand: 'Mano', UpperLeg: 'Muslo', LowerLeg: 'Espinilla', Foot: 'Pie', Toes: 'Dedos del pie' }
const boneLabel = (n: string) => {
  const m = /^(Left|Right)(.+)$/.exec(n)
  return m ? `${BONE_ES[m[2]] ?? m[2]} ${m[1] === 'Left' ? 'izq.' : 'der.'}` : (BONE_ES[n] ?? n)
}

const ADV: readonly string[] = ['scan', 'legs', 'phys', 'batch']

const CSS = `
.al{--bg:#14111a;--panel:#1d1926;--panel2:#272134;--line:#352c44;--ink:#ece6f5;--dim:#9a8fb0;--acc:#9b7bff;--acc2:#5a3fa0;--ok:#7be0a0;--warn:#f0a77b;font:13px/1.45 system-ui,sans-serif;color:var(--ink);background:var(--bg)}
.al *{box-sizing:border-box}
.al button,.al select,.al input[type=text]{font:inherit;color:var(--ink)}
.al .btn{background:var(--panel2);border:1px solid var(--line);border-radius:7px;padding:6px 11px;cursor:pointer;transition:background .15s,border-color .15s}
.al .btn:hover:not(:disabled){background:#32294a;border-color:#4d4066}
.al .btn:disabled{opacity:.45;cursor:default}
.al .btn.pri{background:var(--acc2);border-color:#7456c8}
.al .btn.pri:hover:not(:disabled){background:#6b4cc0}
.al .btn.sm{padding:3px 9px;font-size:12px}
.al .btn.on{background:var(--acc2);border-color:#7456c8}
.al select,.al input[type=text]{background:var(--bg);border:1px solid var(--line);border-radius:7px;padding:5px 8px;min-width:0}
.al input[type=range]{width:100%;accent-color:var(--acc);margin:2px 0}
.al input[type=checkbox]{accent-color:var(--acc)}
.al .dim{color:var(--dim)}
.al .hint{color:var(--dim);font-size:12px;margin-top:2px}
.al .side{display:flex;flex-direction:column;min-height:0;border-left:1px solid var(--line);background:var(--panel)}
.al .vo{position:relative}
.al .vo>summary{list-style:none;cursor:pointer}
.al .vo>summary::-webkit-details-marker{display:none}
.al .vo .tlo-pop{position:absolute;right:0;top:calc(100% + 6px);bottom:auto;z-index:80;width:300px;display:flex;flex-direction:column;gap:7px;padding:10px;background:var(--panel);border:1px solid #4d4066;border-radius:8px;box-shadow:0 10px 30px rgba(0,0,0,.5);font-size:12.5px}
.al .vo .tlo-pop label{display:flex;gap:6px;align-items:center}
.al .subtabs{display:flex;gap:6px;flex-wrap:wrap;padding:8px 14px 0}
.al .subtabs .chip.on{border-color:var(--acc);color:var(--ink);background:var(--acc2)}
.al details.more{border-top:1px solid var(--line);padding:6px 0}
.al details.more>summary{cursor:pointer;padding:6px 14px;font-weight:600}
.al .scroll{flex:1;min-height:0;overflow:auto;padding:12px 14px 16px;display:flex;flex-direction:column;gap:14px}
.al .head{padding:12px 14px 10px;border-bottom:1px solid var(--line)}
.al .title{font-size:15px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.al .chips{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}
.al .chip{background:var(--panel2);border:1px solid var(--line);border-radius:99px;padding:1px 9px;font-size:12px;color:var(--dim)}
.al .chip.ok{color:var(--ok)}.al .chip.warn{color:var(--warn)}
.al .tabs{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:4px;padding:8px 14px 0;border-bottom:1px solid var(--line)}
.al .tab{background:none;border:0;border-bottom:2px solid transparent;padding:8px 4px;cursor:pointer;color:var(--dim);font-weight:550}
.al .tab:hover{color:var(--ink)}
.al .tab.on{color:var(--ink);border-bottom-color:var(--acc)}
.al .sec{display:flex;flex-direction:column;gap:8px}
.al .sec>h3{margin:0;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--dim);font-weight:600;display:flex;justify-content:space-between;align-items:center}
.al .card{background:var(--bg);border:1px solid var(--line);border-radius:9px;padding:10px 12px;display:flex;flex-direction:column;gap:10px}
.al .field>label,.al .field>.lab{display:flex;justify-content:space-between;gap:8px;align-items:baseline}
.al .field .val{color:var(--acc);font-variant-numeric:tabular-nums}
.al .row{display:flex;gap:6px;align-items:center}
.al .grow{flex:1;min-width:0}
.al .list{display:flex;flex-direction:column;gap:3px}
.al .item{display:flex;justify-content:space-between;align-items:center;gap:8px;text-align:left;width:100%;background:none;border:1px solid transparent;border-radius:7px;padding:6px 9px;cursor:pointer}
.al .item:hover{background:var(--panel2)}
.al .item.on{background:var(--acc2);border-color:#7456c8}
.al .item span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.al .issue{padding:6px 9px;border-radius:7px;background:var(--panel2);border-left:3px solid var(--dim)}
.al .issue.warn{border-left-color:var(--warn)}.al .issue.ok{border-left-color:var(--ok)}
.al .web{border:1px solid var(--line);border-radius:9px;overflow:hidden;background:#000}
.al .foot{border-top:1px solid var(--line);padding:10px 14px;display:flex;gap:6px;align-items:center;background:var(--panel)}
.al .float{position:absolute;background:#16121dd9;backdrop-filter:blur(6px);border:1px solid var(--line);border-radius:10px;padding:7px 9px}
.al .empty{color:var(--dim);text-align:center;padding:26px 10px;border:1px dashed var(--line);border-radius:9px}
.al summary{cursor:pointer;padding:4px 0;list-style:none;display:flex;justify-content:space-between}
.al summary::-webkit-details-marker{display:none}
.al summary::before{content:'▸';margin-right:6px;color:var(--dim)}
.al details[open]>summary::before{content:'▾'}
.al{--chg:#f0c36b}
.al .scroll{scrollbar-width:thin;scrollbar-color:#3a3055 transparent;scrollbar-gutter:stable;gap:0;padding:4px 14px 18px}
.al .scroll>.sec{padding:12px 0;border-bottom:1px solid var(--line)}
.al .scroll>.sec:last-child{border-bottom:0}
.al .sech{display:flex;justify-content:space-between;align-items:center;gap:8px;font-weight:600;min-height:26px}
.al .sech .dim{font-weight:400}
.al .grp{display:flex;flex-direction:column;gap:4px}
.al .grp .gt{font-size:12px;padding:0 9px}
.al .acc{border-bottom:1px solid var(--line)}
.al .acc-h{display:flex;align-items:center;gap:6px;min-height:42px}
.al .acc-t{flex:1;min-width:0;display:flex;align-items:center;gap:8px;background:none;border:0;padding:10px 0;cursor:pointer;text-align:left}
.al .acc-t:hover .nm{color:#fff}
.al .acc-t .car{color:var(--dim);width:12px;flex:none}
.al .acc-t .nm{font-weight:650;font-size:14px;flex:none}
.al .acc-t .sum{color:var(--dim);font-size:12px;margin-left:auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.al .acc-t .sum.warn{color:var(--warn)}.al .acc-t .sum.ok{color:var(--ok)}
.al .dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--chg);margin-left:5px;vertical-align:middle;flex:none}
.al .rst{background:none;border:1px solid var(--line);border-radius:6px;color:var(--chg);font-size:12px;padding:2px 8px;cursor:pointer;flex:none}
.al .rst:hover{border-color:var(--chg)}
.al .acc-b{display:flex;flex-direction:column;gap:14px;padding:2px 0 16px 20px}
.al .field .lab .vr{display:flex;align-items:center;gap:4px}
.al .field .rs{background:none;border:0;color:var(--chg);cursor:pointer;padding:0 2px;font-size:14px;line-height:1}
.al .field .rs[hidden]{display:inline;visibility:hidden}
.al .field .hint{margin-top:3px}
.al .field .dflt{color:var(--dim);font-size:11px}
.al .adv{border-top:1px dashed var(--line);padding-top:6px}
.al .adv>summary{justify-content:flex-start;color:var(--dim);font-size:12px;padding:2px 0}
.al .adv>.adv-b{display:flex;flex-direction:column;gap:14px;padding-top:10px}
.al .sep{border-top:1px solid var(--line)}
.al .modbar{display:flex;align-items:center;gap:8px;height:40px;padding:0 14px;border-bottom:1px solid var(--line);font-size:12px}
.al .modbar .grow{flex:1}
.al .seg{display:flex;gap:4px;padding:10px 0 0}
.al .seg button{flex:1;background:var(--panel2);border:1px solid var(--line);border-radius:7px;padding:5px;cursor:pointer}
.al .seg button.on{background:var(--acc2);border-color:#7456c8}
.al .help{margin:0}
.al .help>summary{justify-content:flex-start;color:var(--dim);font-size:12px}
.al .place{border-top:1px solid var(--line);padding:8px 0;gap:6px}
.al .place>summary{padding:4px 0}
.al .place[open]>summary b{color:#fff}
.al :focus-visible{outline:2px solid var(--acc);outline-offset:1px}
.al .dim,.al .hint{color:#aa9fc0}
.al .inc{display:grid;grid-template-columns:16px minmax(0,1fr) auto;gap:4px 8px;align-items:start;padding:7px 9px;border-radius:7px;background:var(--panel2);border-left:3px solid var(--dim)}
.al .inc.alta{border-left-color:#ff6b6b}.al .inc.media{border-left-color:var(--warn)}.al .inc.baja{border-left-color:#e0d27b}.al .inc.info{border-left-color:#7bb8ff}
.al .inc .sv{font-size:11px;line-height:18px;text-align:center}
.al .inc.alta .sv{color:#ff6b6b}.al .inc.media .sv{color:var(--warn)}.al .inc.baja .sv{color:#e0d27b}.al .inc.info .sv{color:#7bb8ff}
.al .inc .rg{grid-column:2;color:var(--dim);font-size:11px}
.al .inc .ac{grid-column:3;grid-row:1/3;display:flex;flex-direction:column;gap:4px}
.al .cnt{font-size:14px}
`

function Chart({ title, a, b, lo, hi, line, t }: { title: string; a: number[]; b: number[]; lo: number; hi: number; line: number; t: number }) {
  const W = 440
  const H = 56
  const pa = useMemo(() => pts(a), [a, hi, lo])
  const pb = useMemo(() => pts(b), [b, hi, lo])
  function pts(v: number[]) { return v.map((y, i) => `${((i / Math.max(1, v.length - 1)) * W).toFixed(1)},${(H - ((Math.min(hi, Math.max(lo, y)) - lo) / (hi - lo)) * H).toFixed(1)}`).join(' ') }
  const ly = H - ((line - lo) / (hi - lo)) * H
  return (
    <div>
      <div className="hint" style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span>{title}</span>
        <span><b style={{ color: '#7bb8ff' }}>■</b> izq <b style={{ color: '#ff9b7b' }}>■</b> der</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', background: '#100d16', borderRadius: 6, display: 'block' }}>
        <line x1={0} x2={W} y1={ly} y2={ly} stroke="#5a4d70" strokeDasharray="3 3" />
        <polyline points={pa} fill="none" stroke="#7bb8ff" strokeWidth={1.4} />
        <polyline points={pb} fill="none" stroke="#ff9b7b" strokeWidth={1.4} />
        <line x1={t * W} x2={t * W} y1={0} y2={H} stroke="#fff" strokeOpacity={0.6} />
      </svg>
    </div>
  )
}

/** Un ajuste. «changed» marca que difiere del original; ↺ lo devuelve al valor original (def). */
function Field({ label, value, hint, changed, def, onReset, children }: { label: string; value?: string; hint?: string; changed?: boolean; def?: string; onReset?: () => void; children: React.ReactNode }) {
  return (
    <div className="field">
      <div className="lab">
        <span>{label}{changed && <i className="dot" title="Modificado respecto al original" />}</span>
        <span className="vr">
          {value && <span className="val">{value}</span>}
          {onReset && <button className="rs" hidden={!changed} tabIndex={changed ? 0 : -1} title={`Volver al original${def ? ` (${def})` : ''}`} onClick={onReset}>↺</button>}
        </span>
      </div>
      {children}
      {hint && <div className="hint">{hint}</div>}
    </div>
  )
}

/** Sección plegable con resumen del estado, marca de «modificada» y restablecer. */
function Sect({ title, summary, tone, changed, onReset, open, onToggle, children }: { title: string; summary?: string; tone?: 'warn' | 'ok'; changed?: boolean; onReset?: () => void; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <section className="acc">
      <div className="acc-h">
        <button className="acc-t" aria-expanded={open} onClick={onToggle}>
          <span className="car">{open ? '▾' : '▸'}</span>
          <span className="nm">{title}</span>
          {changed && <i className="dot" title="Modificada respecto al original" />}
          {summary && <span className={`sum ${tone ?? ''}`}>{summary}</span>}
        </button>
        {changed && onReset && <button className="rst" onClick={onReset} title="Volver esta sección a los valores originales">↺ Restablecer</button>}
      </div>
      {open && <div className="acc-b">{children}</div>}
    </section>
  )
}

/** Ajustes poco habituales, ocultos tras «Avanzado». */
function Adv({ children }: { children: React.ReactNode }) {
  return (
    <details className="adv">
      <summary>Avanzado</summary>
      <div className="adv-b">{children}</div>
    </details>
  )
}

export default function AnimLab() {
  const host = useRef<HTMLDivElement>(null)
  const api = useRef<Api | null>(null)
  const P = useRef<Params>({ playing: true, speed: 1, loop: true, fingers: 1, raw: false, before: false })
  const E = useRef<Edit>({ ...DEFAULT_EDIT })
  const [params, setParams] = useState<Params>(P.current)
  const [editRaw, setEdit] = useState<Edit>(E.current)
  const edit: Edit = editRaw.fingerFix ? editRaw : { ...editRaw, fingerFix: DEFAULT_EDIT.fingerFix }
  const [clips, setClips] = useState<Clip[]>([])
  const [raws, setRaws] = useState<RawTake[]>([])
  const [flags, setFlags] = useState<string[] | null>(null)
  const [info, setInfo] = useState<Info | null>(null)
  const [baseFrames, setBaseFrames] = useState(0)
  const [time, setTime] = useState(0)
  const [status, setStatus] = useState('cargando…')
  const [msg, setMsg] = useState('')
  const [drag, setDrag] = useState(false)
  const [saveName, setSaveName] = useState('')
  const [diag, setDiag] = useState<Diag | null>(null)
  const [rows, setRows] = useState<Row[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [view, setView] = useState<'anim' | 'web'>('anim')
  const [full, setFull] = useState(false)
  const [frozen, setFrozen] = useState(false)
  const frozenRef = useRef(false)
  frozenRef.current = frozen
  const [webNote, setWebNote] = useState('')
  const viewRef = useRef<'anim' | 'web'>('anim')
  viewRef.current = full ? 'web' : view
  const [tab, setTab] = useState<'batch' | 'edit' | 'scan' | 'legs' | 'places' | 'phys'>('edit')
  const [slots, setSlots] = useState<Record<string, Slot>>({})
  const [fl, setFl] = useState<Flags>(emptyFlags()) // public/anim/flags.json: disabled clips / gags (affect the site) and review marks (studio only)
  const flRef = useRef<Flags>(fl)
  const [route, setRoute] = useState('/')
  const [reload, setReload] = useState(0)
  // an age answer left over from an earlier press of «yes» would make the preview skip the +18 alert: forget it once
  useEffect(() => {
    try { localStorage.removeItem('rk-age') } catch {}
    try { document.cookie = 'rk_age=; max-age=0; path=/' } catch {}
  }, [])
  const [openFr, setOpenFr] = useState('')
  const [boneSel, setBoneSel] = useState('Hips')
  const [openSec, setOpenSec] = useState<Record<string, boolean>>({})
  const [q, setQ] = useState('')
  const [sideW, setSideW, resetSideW] = useSize('side', 520, 340, 1000)
  const [lib, setLib] = useState<Library>(emptyLib())
  // web preview quality: the site lowers it by itself when the machine struggles (and remembers it for a week); this forces a level and shows the one in use
  const [qual, setQual] = useState('auto')
  const [qNow, setQNow] = useState('')
  useEffect(() => { try { setQual(localStorage.getItem('animlab-q') ?? 'auto') } catch {} }, [])
  const libAt = useRef(0) // a poll must not undo a change made a moment ago
  const [loopMsg, setLoopMsg] = useState<{ text: string; undo: { start: number; end: number; loop: boolean; loopN: number } } | null>(null)
  const clipName = info?.name
  useEffect(() => setLoopMsg(null), [clipName])
  const [baseBones, setBaseBones] = useState<string[]>([])
  // keyframes per bone (timeline + gizmo)
  const [kfBone, setKfBone] = useState('LeftHand')
  const [selKey, setSelKey] = useState<number | null>(null)
  const [gizmoOn, setGizmoOn] = useState(true)
  const [gMode, setGMode] = useState<GMode>('rotate')
  const [ikSide, setIkSide] = useState<'Left' | 'Right'>('Left')
  const [endWorld, setEndWorld] = useState({ hand: false, foot: true }) // the hand / foot keeps its world orientation while the limb moves
  const [zone, setZone] = useState({ on: true, n: 8 }) // «solo esta zona»: anchors at 0 around every key made with the gizmo
  const zoneRef = useRef(zone)
  zoneRef.current = zone
  const [ikNote, setIkNote] = useState('')
  const [pGroup, setPGroup] = useState<Group>('all')
  const [clipPose, setClipPose] = useState<{ pose: Pose; f: number; group: Group } | null>(null)
  const [hold, setHold] = useState({ a: 0, b: 30, fi: 6, fo: 6, space: 'local' as 'local' | 'world' })
  const [userPoses, setUserPoses] = useState<Saved[]>([])
  const [poseName, setPoseName] = useState('')
  const [poseMsg, setPoseMsg] = useState('')
  const [seeds, setSeeds] = useState<{ id: string; name: string; pose: Pose }[]>([])
  useEffect(() => setUserPoses(loadPoses()), [])
  const kfRef = useRef({
    pause: () => {},
    live: (_b: string, _f: number, _v: [number, number, number]) => {},
    liveKeys: (_k: Keys | undefined) => {},
    finish: (_bones: string[], _f: number) => {},
    endWorld: (_kind: 'hand' | 'foot') => false as boolean,
    note: (_t: string) => {},
  })
  const setBone = (n: string, p: Partial<BoneEdit>) => {
    const cur = E.current.bones[n] ?? { x: 0, y: 0, z: 0, follow: false, mirror: false }
    const bones = { ...E.current.bones, [n]: { ...cur, ...p } }
    if (isZero(bones[n])) delete bones[n]
    upEdit({ bones })
  }
  const pending = useRef('')
  const pendingMsgs = useRef<Msg[] | null>(null) // gag messages waiting for the preview to finish loading a page
  const pendingVar = useRef<number | undefined>(undefined)
  const pendingGlass = useRef(false)
  const bc = useRef<BroadcastChannel | null>(null)
  const floorMsg = useRef<number | null>(null)
  const postBc = (m: unknown) => { try { bc.current?.postMessage(m) } catch {} } // late timers / HMR can hit a closed channel
  useEffect(() => {
    bc.current = new BroadcastChannel('animlab')
    fetch('/anim/slots.json', { cache: 'no-store' }).then((r) => r.json()).then((raw: Record<string, Record<string, unknown>>) => { const n: Record<string, Slot> = {}; for (const [k, v] of Object.entries(raw)) n[k] = Array.isArray(v.variants) ? (v as unknown as Slot) : { mode: 'random', variants: [v as Variant] }; setSlots(n) }).catch(() => {})
    return () => bc.current?.close()
  }, [])
  useEffect(() => {
    fetch('/anim/flags.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((j) => { flRef.current = parseFlags(j); setFl(flRef.current) }).catch(() => {})
  }, [])
  /** Every change writes the whole flags.json (validated by /lab/anim/flags) and tells the site to re-read it. */
  const saveFlags = async (n: Flags, site: boolean) => {
    flRef.current = n
    setFl(n)
    try {
      await fetch('/lab/anim/flags', { method: 'POST', body: JSON.stringify(n) })
      if (site) postBc({ flags: true })
    } catch {}
  }
  const saveLib = (l: Library) => {
    libAt.current = Date.now()
    setLib(l)
    fetch('/lab/anim/library', { method: 'POST', body: JSON.stringify(l) }).catch(() => {})
  }
  /** Deletes a ready clip (moved to .anim-trash) and clears every reference to it; returns an error text or null. */
  const deleteClip = async (name: string): Promise<string | null> => {
    try {
      const r = await fetch('/lab/anim/delete', { method: 'POST', body: JSON.stringify({ name }) })
      const j = (await r.json().catch(() => ({}))) as { error?: string }
      if (!r.ok) return j.error ?? 'no se pudo borrar'
    } catch {
      return 'no se pudo borrar'
    }
    libAt.current = 0
    await Promise.all([
      fetch('/anim/slots.json', { cache: 'no-store' }).then((r) => r.json()).then((raw: Record<string, Record<string, unknown>>) => { const n: Record<string, Slot> = {}; for (const [k, v] of Object.entries(raw)) n[k] = Array.isArray(v.variants) ? (v as unknown as Slot) : { mode: 'random', variants: [v as Variant] }; setSlots(n) }).catch(() => {}),
      fetch('/anim/flags.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((j) => { flRef.current = parseFlags(j); setFl(flRef.current) }).catch(() => {}),
      refreshList(),
    ])
    postBc({ slots: true, flags: true })
    return null
  }
  /** Renames a clip file and every reference to it (slots, flags, library); returns an error text or null. */
  const renameClip = async (from: string, to: string): Promise<string | null> => {
    try {
      const r = await fetch('/lab/anim/rename', { method: 'POST', body: JSON.stringify({ from, to }) })
      const j = (await r.json().catch(() => ({}))) as { error?: string }
      if (!r.ok) return j.error ?? 'no se pudo renombrar'
    } catch {
      return 'no se pudo renombrar'
    }
    libAt.current = 0
    await Promise.all([
      fetch('/anim/slots.json', { cache: 'no-store' }).then((r) => r.json()).then((raw: Record<string, Record<string, unknown>>) => { const n: Record<string, Slot> = {}; for (const [k, v] of Object.entries(raw)) n[k] = Array.isArray(v.variants) ? (v as unknown as Slot) : { mode: 'random', variants: [v as Variant] }; setSlots(n) }).catch(() => {}),
      fetch('/anim/flags.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((j) => { flRef.current = parseFlags(j); setFl(flRef.current) }).catch(() => {}),
      refreshList(),
    ])
    postBc({ slots: true, flags: true })
    if (info?.name === from) api.current?.loadUrl(`/anim/ready/${encodeURIComponent(to)}.json`, to)
    return null
  }
  type Qwin = Window & { __mascotQuality?: number | null; __mascot?: { stats?: () => { levelName?: string } } }
  useEffect(() => {
    const win = () => (document.querySelector('iframe') as HTMLIFrameElement | null)?.contentWindow as Qwin | null | undefined
    const apply = () => { try { const w = win(); if (w && 'location' in w) w.__mascotQuality = qual === 'auto' ? null : +qual } catch {} }
    const ts = [0, 2500, 6000, 12000].map((ms) => setTimeout(apply, ms))
    const id = setInterval(() => { try { setQNow(win()?.__mascot?.stats?.()?.levelName ?? '') } catch {} }, 2000)
    return () => { ts.forEach(clearTimeout); clearInterval(id) }
  }, [qual, reload, route])
  const flagApi: FlagApi = {
    flags: fl,
    review: (id, note) => {
      const c = flRef.current
      const review = { ...c.review }
      if (note === null) delete review[id]
      else review[id] = { note, at: review[id]?.at ?? Date.now() }
      saveFlags({ ...c, review }, false)
    },
    gag: (id, off) => {
      const c = flRef.current
      const d = { ...c.disabledGags }
      if (off) d[id] = true
      else delete d[id]
      saveFlags({ ...c, disabledGags: d }, true)
    },
    shiftVar: (pose, i) => {
      const c = flRef.current
      const pre = `var:${pose}:`
      const review: Flags['review'] = {}
      for (const [k, v] of Object.entries(c.review)) {
        const n = k.startsWith(pre) ? +k.slice(pre.length) : -1
        if (n < 0) review[k] = v
        else if (n !== i) review[n > i ? pre + (n - 1) : k] = v
      }
      if (JSON.stringify(review) !== JSON.stringify(c.review)) saveFlags({ ...c, review }, false)
    },
    clip: (name, off) => {
      const c = flRef.current
      const d = { ...c.disabledClips }
      if (off) d[name] = true
      else delete d[name]
      saveFlags({ ...c, disabledClips: d }, true)
    },
  }
  const slotsTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const saveSlots = async (n: Record<string, Slot>, live?: { fr: Framing | null; pose: string; idx: number }) => {
    setSlots(n)
    if (live !== undefined) postBc({ framing: live.fr, pose: live.pose, idx: live.idx }) // framing sliders: the preview updates at once, the file is written once you stop
    if (slotsTimer.current) clearTimeout(slotsTimer.current)
    const write = async () => {
      await fetch('/lab/anim/slots', { method: 'POST', body: JSON.stringify(n) })
      postBc({ slots: true })
    }
    if (live === undefined) return write()
    slotsTimer.current = setTimeout(write, 400)
  }
  /** Edit one slot (key = `pose` general, or `pose@action` for one action's own);  a slot with no variants disappears. Saved at once; the web preview re-reads it. */
  const editSlot = (pose: string, fn: (s: Slot) => Slot, liveIdx?: number) => {
    const n = { ...slots }
    const nx = fn(n[pose] ?? { mode: 'random', variants: [] })
    if (nx.variants.length) n[pose] = nx
    else delete n[pose]
    saveSlots(n, liveIdx === undefined ? undefined : { fr: framingOf(nx.variants[liveIdx] ?? {}, pose), pose, idx: liveIdx })
  }
  const patchVar = (pose: string, i: number, patch: Partial<Variant>) =>
    editSlot(pose, (s) => ({ ...s, variants: s.variants.map((v, j) => {
      if (j !== i) return v
      const cur: Record<string, unknown> = { ...v, ...patch }
      for (const k of Object.keys(cur)) if (cur[k] === undefined || cur[k] === false || cur[k] === '') delete cur[k]
      return cur as Variant
    }) }), 'zoom' in patch || 'dx' in patch || 'dy' in patch || 'yaw' in patch ? i : undefined)
  // Lugares: send messages to the preview. Most go to the site by BroadcastChannel (clips.ts); three are done here, inside the iframe:
  // { type: 'texto' } types it, { keys: [...] } presses keys, { call: 'fn', args } calls window.fn (dev hooks such as __rafflesDraw).
  const runMsg = (m: Msg) => {
    try {
      const w = (document.querySelector('iframe') as HTMLIFrameElement | null)?.contentWindow as (Window & Record<string, unknown>) | null | undefined
      if (!w) return
      const press = (k: string) => { w.dispatchEvent(new (w as unknown as typeof globalThis).KeyboardEvent('keydown', { key: k, bubbles: true })) }
      if (typeof m.type === 'string') for (const ch of m.type) press(ch)
      else if (Array.isArray(m.keys)) for (const k of m.keys) press(String(k))
      else if (typeof m.call === 'string') { const f = w[m.call]; if (typeof f === 'function') (f as (...a: unknown[]) => void)(...((m.args as unknown[]) ?? [])) }
      else postBc(m)
    } catch {}
  }
  const sendMsgs = (ms: Msg[], delay = 0) => ms.forEach((m, i) => setTimeout(() => runMsg(m), delay + i * 700))
  const fire = (f: Fire) => {
    setView('web')
    postBc({ release: true })
    if (f.route !== route) {
      pendingMsgs.current = f.msgs
      setRoute(f.route)
    } else sendMsgs(f.msgs, view === 'web' ? 0 : 900) // the preview wakes up when it becomes visible: a message sent while it still sleeps is lost
  }
  // the +18 glass poses only have a slot after you press «yes, I'm 18+»: the studio waits for you to do it
  const glassOn = useRef(false)
  const sendPose = (pose: string, variant?: number, glass?: boolean) => {
    // ask the page itself (same origin) whether the glass slot exists: a flag would go stale when the gate restarts on its own
    let inGlass = false
    try { inGlass = !!(document.querySelector('iframe') as HTMLIFrameElement | null)?.contentDocument?.getElementById('gglass') } catch {}
    if (glass && !inGlass) {
      // never press «yes» for her: wait (up to a minute) until you accept the alert yourself, then play the pose
      glassOn.current = true
      setWebNote('Pulsa «yes, I’m 18+» en la alerta: la pose de cristal se reproducirá sola cuando llegue al cristal.')
      const t0 = Date.now()
      const wait = () => {
        let ok = false
        try { ok = !!(document.querySelector('iframe') as HTMLIFrameElement | null)?.contentDocument?.getElementById('gglass') } catch {}
        if (ok) { setWebNote(''); setTimeout(() => postBc({ pose, variant }), 1500) }
        else if (Date.now() - t0 < 60000) setTimeout(wait, 400)
        else setWebNote('')
      }
      wait()
    } else postBc({ pose, variant })
  }
  const tryPose = (place: Pick<Sec, 'id' | 'route'>, pose: string, variant?: number) => {
    setView('web')
    const tv = variant === undefined ? undefined : slots[pose]?.variants[variant]
    if (tv && (tv.off || (tv.clip && fl.disabledClips[tv.clip]))) setWebNote('Variación desactivada: la web no la elige; aquí la fuerzas para trabajarla.')
    const base = splitKey(pose).pose
    const glass = place.id === 'age' && base !== 'leanIn' && (isFg(pose) || base === 'flail') // the launch continues the glass act; «leanIn» is also used all over the site, so it plays without the alert
    if (place.route !== route) {
      pending.current = pose
      pendingVar.current = variant
      pendingGlass.current = glass
      setRoute(place.route)
    } else if (view === 'web') sendPose(pose, variant, glass)
    else setTimeout(() => sendPose(pose, variant, glass), 900) // first try: the preview is still asleep (hidden tab) and drops the pose until it wakes
  }
  // the site only draws the 3D mascot on a desktop-wide page (>=768px): render it at 820px and shrink to the panel
  const wrap = useRef<HTMLDivElement>(null)
  const [wsize, setWsize] = useState({ w: 1000, h: 700 })
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(() => { if (el.clientWidth > 0) setWsize({ w: el.clientWidth, h: el.clientHeight }) })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setFull(false)
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])
  // the hidden web preview sleeps (no drawing): two live WebGL scenes at once made everything lag
  const webOn = full || view === 'web'
  const webOnRef = useRef(webOn)
  webOnRef.current = webOn
  useEffect(() => {
    postBc({ sleep: !webOn })
  }, [webOn])
  const vw = Math.max(wsize.w, 1000) // the site only draws the 3D mascot at >=768px wide: render wide and shrink if the pane is narrow
  const scale = Math.max(0.1, wsize.w / vw)
  const timeRef = useRef(0)
  const rebuildTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // every change to an edited clip is saved on its own ~1.2 s after the last touch (to «Listas», under the name box)
  const [saved, setSaved] = useState('')
  const autoTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const saveNameRef = useRef('')
  const autoSave = () => {
    if (autoTimer.current) clearTimeout(autoTimer.current)
    autoTimer.current = setTimeout(async () => {
      const data = api.current?.exportData()
      const name = saveNameRef.current
      if (!data || !/^[\w.+\- ]{1,80}$/.test(name)) return
      setSaved('guardando…')
      const r = await fetch('/lab/anim/save', { method: 'POST', body: JSON.stringify({ name, data }) }).catch(() => null)
      setSaved(r?.ok ? `✓ guardado solo · ${new Date().toLocaleTimeString()}` : '⚠ no se pudo guardar')
      if (r?.ok) refreshList()
    }, 1200)
  }
  const set = (p: Partial<Params>) => {
    const fingers = p.fingers !== undefined && p.fingers !== P.current.fingers
    Object.assign(P.current, p)
    setParams({ ...P.current })
    if (fingers) {
      if (rebuildTimer.current) clearTimeout(rebuildTimer.current)
      rebuildTimer.current = setTimeout(() => api.current?.rebuild(), 120)
      autoSave()
    }
  }
  // comparador A/B (no se guarda en el clip): el avatar principal es A, el fantasma es B
  const C = useRef<Cmp>({ ...DEFAULT_CMP })
  const [cmp, setCmpS] = useState<Cmp>(C.current)
  const [cmpNote, setCmpNote] = useState('')
  const setCmp = (p: Partial<Cmp>) => {
    Object.assign(C.current, p)
    setCmpS({ ...C.current })
    if (C.current.mode !== 'off' && P.current.before) {
      set({ before: false }) // con el comparador activo se ven los dos a la vez: el visor principal vuelve al clip real
      api.current?.rebuild()
    } else api.current?.compare()
  }
  const upEdit = (p: Partial<Edit>, live = false) => {
    E.current = { ...E.current, fingerFix: E.current.fingerFix ?? DEFAULT_EDIT.fingerFix, ...p }
    setEdit(E.current)
    if (live && rebuildTimer.current) { /* gizmo drag: keep the pending rebuild so the avatar follows while dragging */ } else {
      if (rebuildTimer.current) clearTimeout(rebuildTimer.current)
      rebuildTimer.current = setTimeout(() => { rebuildTimer.current = null; api.current?.rebuild() }, 120)
    }
    autoSave()
  }

  kfRef.current = {
    pause: () => set({ playing: false }),
    live: (b, f, v) => upEdit({ keys: keyNew(E.current.keys, b, f, v) }, true),
    liveKeys: (k) => upEdit({ keys: k }, true),
    // end of a gizmo drag: with «solo esta zona» on, anchors at 0 are added around the new keys so the retouch doesn't carry on through the whole clip
    finish: (bones, f) => {
      if (!zoneRef.current.on || !info) return
      const k = addZone(E.current.keys, bones, f, info.frames, zoneRef.current.n)
      if (k !== E.current.keys) upEdit({ keys: k })
    },
    endWorld: (kind) => endWorld[kind],
    note: setIkNote,
  }

  const refreshList = useCallback(async () => {
    try {
      const r = await (await fetch('/lab/anim/list', { cache: 'no-store' })).json()
      setClips(r.clips as Clip[])
      setRaws(r.raw as RawTake[])
      setFlags(r.flags as string[] | null)
      if (Date.now() - libAt.current > 3000 && r.library) setLib(r.library as Library)
    } catch {
      /* dev server restarting */
    }
  }, [])

  useEffect(() => {
    refreshList()
    const id = setInterval(refreshList, 4000)
    return () => clearInterval(id)
  }, [refreshList])

  useEffect(() => {
    let disposed = false
    let raf = 0
    let cleanup = () => {}
    ;(async () => {
      const THREE = (await import('three')) as typeof THREE_T
      const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
      const { MeshoptDecoder } = await import('three/examples/jsm/libs/meshopt_decoder.module.js')
      const { OrbitControls } = await import('three/examples/jsm/controls/OrbitControls.js')
      const { TransformControls } = await import('three/examples/jsm/controls/TransformControls.js')
      const { clone: cloneSkinned } = await import('three/examples/jsm/utils/SkeletonUtils.js')
      const { applyLilMaterials, createLightRig } = await import('../../../(site)/mascot/material')
      if (disposed || !host.current) return

      const el = host.current
      const W = () => el.clientWidth
      const H = () => el.clientHeight
      const renderer = new THREE.WebGLRenderer({ antialias: true })
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25))
      renderer.setSize(W(), H(), false)
      renderer.domElement.style.cssText = 'display:block;width:100%;height:100%'
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = THREE.BasicShadowMap
      el.appendChild(renderer.domElement)
      const maxTextures = renderer.capabilities.maxTextures

      const scene = new THREE.Scene()
      scene.background = new THREE.Color('#16131a')
      const camera = new THREE.PerspectiveCamera(30, W() / H(), 0.1, 50)
      const controls = new OrbitControls(camera, renderer.domElement)
      controls.target.set(0, 0.87, 0)
      const rig = createLightRig(scene)
      scene.add(new THREE.GridHelper(6, 12, 0x5a4d70, 0x2c2538))
      // fake floor the feet are planted on (shown while the option is on)
      const floorGrp = new THREE.Group()
      const fm = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshBasicMaterial({ color: 0x4fd8ff, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }))
      fm.rotation.x = -Math.PI / 2
      floorGrp.add(fm, new THREE.GridHelper(1.4, 14, 0x4fd8ff, 0x2a7f99))
      floorGrp.visible = false
      scene.add(floorGrp)
      const showFloor = () => {
        const l = E.current.legs
        const on = !!(l.plant && l.floorOn)
        floorGrp.visible = on
        if (on) floorGrp.position.y = (l.floor ?? 0) + 0.002
        floorMsg.current = on ? (l.floor ?? 0) : null
        postBc({ floor: floorMsg.current })
        need = true
      }

      const CAMS = {
        front: { p: [0, 0.95, 4.2], t: [0, 0.87, 0] },
        side: { p: [4.2, 0.95, 0], t: [0, 0.87, 0] },
        q3: { p: [2.4, 1.3, 3.4], t: [0, 0.87, 0] },
        head: { p: [0, 1.45, 1.6], t: [0, 1.45, 0] },
        legs: { p: [1.6, 0.5, 2.4], t: [0, 0.45, 0] },
      } as const
      const cam = (k: keyof typeof CAMS) => {
        camera.position.set(...(CAMS[k].p as unknown as [number, number, number]))
        controls.target.set(...(CAMS[k].t as unknown as [number, number, number]))
        controls.update()
      }
      cam('front')

      // ---- mascot
      const base = '/mascot/serene'
      const loader = new GLTFLoader()
      loader.setMeshoptDecoder(MeshoptDecoder)
      const [gltf, mats] = await Promise.all([loader.loadAsync(`${base}/airi.glb`), fetch(`${base}/mats.json`).then((r) => r.json())])
      if (disposed) return
      applyLilMaterials(gltf.scene, mats, base, rig, { maxTextures })
      scene.add(gltf.scene)
      gltf.scene.updateMatrixWorld(true)

      const humanoid = (gltf.scene.userData.humanoid ?? {}) as Record<string, string>
      type Pair = { name: string; node: THREE_T.Object3D; restW: THREE_T.Quaternion; finger: boolean; depth: number }
      const pairs: Pair[] = []
      for (const [name, nodeName] of Object.entries(humanoid)) {
        const node = gltf.scene.getObjectByName(nodeName) ?? gltf.scene.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(nodeName))
        if (!node) continue
        let depth = 0
        for (let p = node.parent; p; p = p.parent) depth++
        pairs.push({ name, node, restW: node.getWorldQuaternion(new THREE.Quaternion()), finger: FINGER.test(name), depth })
      }
      pairs.sort((a, b) => a.depth - b.depth)
      const hips = pairs.find((p) => p.name === 'Hips')
      const feet = pairs.filter((p) => p.name === 'LeftFoot' || p.name === 'RightFoot')
      const hipsRestLocal = hips ? hips.node.position.clone() : new THREE.Vector3()
      const hipsRestWorld = hips ? hips.node.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3()
      const rest: Rest = {}
      for (const p of pairs) {
        const w = p.node.getWorldPosition(new THREE.Vector3())
        rest[p.name] = [w.x, w.y, w.z]
      }

      // ---- skeleton overlay: lines between the mascot's humanoid bones + a dot per joint
      const pairNodes = new Set(pairs.map((p) => p.node))
      const skelEdges: [THREE_T.Object3D, THREE_T.Object3D][] = []
      for (const p of pairs) for (let a = p.node.parent; a; a = a.parent) if (pairNodes.has(a)) { skelEdges.push([p.node, a]); break }
      const skel = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x66e0ff, depthTest: false, transparent: true }))
      skel.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(skelEdges.length * 6), 3))
      const joints = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0xffb36b, size: 7, sizeAttenuation: false, depthTest: false }))
      joints.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pairs.length * 3), 3))
      for (const o of [skel, joints]) {
        o.renderOrder = 11
        o.frustumCulled = false
        o.visible = false
        scene.add(o)
      }
      const updSkel = () => {
        skel.visible = joints.visible = P.current.raw
        if (!P.current.raw) return
        const a = skel.geometry.attributes.position as THREE_T.BufferAttribute
        skelEdges.forEach(([c, pr], i) => {
          c.getWorldPosition(tmpV)
          a.setXYZ(i * 2, tmpV.x, tmpV.y, tmpV.z)
          pr.getWorldPosition(tmpV)
          a.setXYZ(i * 2 + 1, tmpV.x, tmpV.y, tmpV.z)
        })
        a.needsUpdate = true
        const j = joints.geometry.attributes.position as THREE_T.BufferAttribute
        pairs.forEach((p, i) => {
          p.node.getWorldPosition(tmpV)
          j.setXYZ(i, tmpV.x, tmpV.y, tmpV.z)
        })
        j.needsUpdate = true
      }

      // ---- gizmo: rotates the selected bone through keyframes (a proxy sits on the bone; its rotation during a drag becomes a key)
      const proxy = new THREE.Object3D()
      scene.add(proxy)
      const tc = new TransformControls(camera, renderer.domElement)
      tc.setMode('rotate')
      tc.setSpace('world')
      tc.setSize(0.8)
      const tcRoot = tc.getHelper()
      tcRoot.visible = false
      scene.add(tcRoot)
      let gizmoBone: string | null = null
      let gizmoNode: THREE_T.Object3D | null = null
      let gizmoDrag = false
      let gMode: GMode = 'rotate'
      let ik: IkCtx | null = null // pose snapshot while an IK / look-at drag is running
      let ikBones: string[] = []
      let dragF = 0
      let hipsV0: [number, number, number] = [0, 0, 0] // hips-position drag: the key value and gizmo position when it began
      const hipsP0 = new THREE.Vector3()
      const dragStart = new THREE.Quaternion()
      const gEu = new THREE.Euler()
      const frameNow = () => Math.max(0, Math.min(Math.round(duration * FPS), Math.round(timeRef.current * FPS)))
      const placeGizmo = () => {
        if (!gizmoNode || gizmoDrag) return
        if (gMode === 'look' && edited) {
          const c = ikCtx(rest, edited.q, edited.hips, undefined, Math.min(frameNow(), edited.frames - 1))
          const g = gazePoint(c)
          if (g) proxy.position.copy(g)
          else gizmoNode.getWorldPosition(proxy.position)
        } else gizmoNode.getWorldPosition(proxy.position)
        proxy.quaternion.identity()
        proxy.updateMatrixWorld()
      }
      const setGizmo = (bone: string | null, mode: GMode = 'rotate') => {
        const node = bone ? pairs.find((p) => p.name === bone)?.node ?? null : null
        if (gizmoDrag) return
        gizmoBone = node ? bone : null
        gizmoNode = node
        gMode = mode
        tc.setMode(mode === 'rotate' ? 'rotate' : 'translate')
        tc.setSpace('world')
        if (node) {
          tc.attach(proxy)
          placeGizmo()
        } else tc.detach()
        need = true
      }
      // pose of the clip WITHOUT its keys (the keys are solved on top of it)
      const preData = () => (baseData ? buildEdited(baseData, { ...effEdit(E.current), keys: undefined, fixes: undefined }, rest) : null)
      const ikBegin = (f: number) => {
        const pre = preData()
        if (!pre) return false
        ik = ikCtx(rest, pre.q, pre.hips, E.current.keys, f)
        return true
      }
      /** One step of an IK drag: solves the limb (or the gaze) from the snapshot taken when the drag began and writes the keys. */
      const ikMove = (mode: GMode, side: 'Left' | 'Right', target: THREE_T.Vector3) => {
        if (!ik) return null
        if (mode === 'look') {
          const r = ikLook(ik, target)
          if (!r) return null
          ikBones = r.bones
          kfRef.current.liveKeys(r.keys)
          kfRef.current.note(r.err > 1 ? `Mirada al límite del cuello (${r.err.toFixed(0)}° sin alcanzar)` : '')
          return { clamped: r.err > 1, end: [0, 0, 0] }
        }
        const r = ikLimb(ik, mode === 'hand' ? 'arm' : 'leg', side, target, kfRef.current.endWorld(mode === 'hand' ? 'hand' : 'foot'))
        if (!r) return null
        ikBones = r.bones
        kfRef.current.liveKeys(r.keys)
        kfRef.current.note(r.clamped ? 'Fuera de alcance: el miembro se estira hasta donde llega' : '')
        return { clamped: r.clamped, end: r.end.toArray() }
      }
      const ikEnd = () => {
        if (ikBones.length) kfRef.current.finish(ikBones, ik!.f)
        ik = null
        ikBones = []
      }
      tc.addEventListener('dragging-changed', (ev) => {
        const on = !!(ev as unknown as { value: boolean }).value
        controls.enabled = !on
        gizmoDrag = on
        if (on && gizmoBone) {
          kfRef.current.pause()
          dragF = frameNow()
          if (gMode === 'rotate') {
            const v = keyAt(E.current.keys, gizmoBone, dragF)
            dragStart.setFromEuler(gEu.set(v[0] * DEG, v[1] * DEG, v[2] * DEG, 'XYZ'))
          } else if (gMode === 'hips') {
            hipsV0 = keyAt(E.current.keys, 'HipsPos', dragF)
            hipsP0.copy(proxy.position)
          } else if (!ikBegin(dragF)) gizmoDrag = false
        } else {
          if (gMode === 'hips') kfRef.current.finish(['HipsPos'], dragF)
          else if (gMode === 'rotate' && gizmoBone) kfRef.current.finish([gizmoBone], dragF)
          else if (ik) ikEnd()
          proxy.quaternion.identity()
          placeGizmo()
        }
        need = true
      })
      tc.addEventListener('objectChange', () => {
        if (!gizmoDrag || !gizmoBone) return
        if (gMode === 'rotate') {
          gEu.setFromQuaternion(tmpQ.copy(proxy.quaternion).multiply(dragStart), 'XYZ')
          kfRef.current.live(gizmoBone, dragF, [gEu.x / DEG, gEu.y / DEG, gEu.z / DEG])
        } else if (gMode === 'hips') {
          kfRef.current.live('HipsPos', dragF, [hipsV0[0] + (proxy.position.x - hipsP0.x) * 100, hipsV0[1] + (proxy.position.y - hipsP0.y) * 100, hipsV0[2] + (proxy.position.z - hipsP0.z) * 100])
        } else ikMove(gMode, gizmoBone.startsWith('Right') ? 'Right' : 'Left', proxy.position)
        need = true
      })
      tc.addEventListener('change', () => (need = true))

      // ---- clip sources: both give, per bone, the WORLD rotation relative to the clip's own rest pose
      type Src = {
        prepare: (t: number) => void
        delta: (name: string, out: THREE_T.Quaternion) => boolean
        hips: (out: THREE_T.Vector3) => boolean
        has: (name: string) => boolean
        abs: boolean
      }
      const _q = new THREE.Quaternion()
      const tmpV = new THREE.Vector3()
      const fromGlb = (scene3: THREE_T.Object3D, anim: THREE_T.AnimationClip): Src => {
        const mixer = new THREE.AnimationMixer(scene3)
        mixer.clipAction(anim).play()
        scene3.updateMatrixWorld(true)
        const nodes = new Map<string, { n: THREE_T.Object3D; rest: THREE_T.Quaternion }>()
        for (const p of pairs) {
          const n = scene3.getObjectByName(p.name)
          if (n) nodes.set(p.name, { n, rest: n.getWorldQuaternion(new THREE.Quaternion()) })
        }
        return {
          abs: false,
          prepare: (t) => {
            mixer.setTime(t)
            scene3.updateMatrixWorld(true)
          },
          delta: (name, out) => {
            const e = nodes.get(name)
            if (!e) return false
            e.n.getWorldQuaternion(out)
            out.multiply(_q.copy(e.rest).invert())
            return true
          },
          hips: (out) => {
            const e = nodes.get('Hips')
            if (!e) return false
            e.n.getWorldPosition(out)
            return true
          },
          has: (n) => nodes.has(n),
        }
      }
      const fromJson = (d: Raw): Src => {
        let f0 = 0
        let f1 = 0
        let a = 0
        return {
          abs: true,
          prepare: (t) => {
            const x = Math.max(0, Math.min(d.frames - 1, t * d.fps))
            f0 = Math.floor(x)
            f1 = Math.min(d.frames - 1, f0 + 1)
            a = x - f0
          },
          delta: (name, out) => {
            const arr = d.q[name]
            if (!arr) return false
            out.set(arr[f0 * 4], arr[f0 * 4 + 1], arr[f0 * 4 + 2], arr[f0 * 4 + 3])
            if (a > 0 && f1 !== f0) out.slerp(_q.set(arr[f1 * 4], arr[f1 * 4 + 1], arr[f1 * 4 + 2], arr[f1 * 4 + 3]), a)
            return true
          },
          hips: (out) => {
            const h = d.hips
            if (!h || h.length < 3 * d.frames) return false
            out.set(h[f0 * 3], h[f0 * 3 + 1], h[f0 * 3 + 2]).lerp(tmpV.set(h[f1 * 3], h[f1 * 3 + 1], h[f1 * 3 + 2]), a)
            return true
          },
          has: (n) => !!d.q[n],
        }
      }

      // ---- clip state
      let src: Src | null = null
      let clipScene: THREE_T.Object3D | null = null
      let duration = 0
      let hipsRef = new THREE.Vector3()
      let hipsScale = 1
      let rawLines: THREE_T.LineSegments | null = null
      let rawEdges: [THREE_T.Object3D, THREE_T.Object3D][] = []
      let baseData: Raw | null = null
      let baseName = ''
      let srcUrl = '' // url of the baked take being edited (saved in the clip so it can be reopened with all its settings)
      let edited: ReturnType<typeof buildEdited> | null = null
      const gl = new THREE.Quaternion()
      const tmpQ = new THREE.Quaternion()
      const tmpP = new THREE.Vector3()
      const idQ = new THREE.Quaternion()

      // Retarget of a clip source onto a copy of the mascot skeleton: `nodes[i]` is the bone matching pairs[i] (the main avatar's own nodes, or the ghost's).
      const mainNodes = pairs.map((p) => p.node)
      const hipsIdx = hips ? pairs.indexOf(hips) : -1
      const retarget = (nodes: THREE_T.Object3D[], root: THREE_T.Object3D, s: Src, t: number, hRef: THREE_T.Vector3, hScale: number) => {
        s.prepare(t)
        for (let i = 0; i < pairs.length; i++) {
          const p = pairs[i]
          const node = nodes[i]
          if (!node || !s.delta(p.name, gl)) continue
          const target = gl.multiply(p.restW)
          const par = node.parent
          if (par) {
            par.updateWorldMatrix(true, false)
            par.getWorldQuaternion(tmpQ)
            node.quaternion.copy(tmpQ.invert().multiply(target))
          } else node.quaternion.copy(target)
          node.updateMatrix()
        }
        const hn = hipsIdx >= 0 ? nodes[hipsIdx] : null
        if (hn && s.hips(tmpP)) {
          if (s.abs) tmpP.sub(hipsRestWorld)
          else tmpP.sub(hRef).multiplyScalar(hScale)
          const par = hn.parent
          if (par) {
            par.updateWorldMatrix(true, false)
            par.getWorldQuaternion(tmpQ)
            tmpP.applyQuaternion(tmpQ.invert())
          }
          hn.position.copy(hipsRestLocal).add(tmpP)
        }
        root.updateMatrixWorld(true)
      }
      /** Mean hips position over the clip (= reference, "in place") and the scale that fits the clip's hips height to the mascot's. */
      const hipsStats = (s: Src, dur: number) => {
        const ref = new THREE.Vector3()
        const frames = Math.max(2, Math.round(dur * FPS) + 1)
        let n = 0
        for (let f = 0; f < frames; f++) {
          s.prepare(Math.min(dur, f / FPS))
          if (s.hips(tmpP)) {
            ref.add(tmpP)
            n++
          }
        }
        if (n) ref.divideScalar(n)
        return { ref, scale: n && hipsRestWorld.y > 0 && ref.y > 0.2 ? hipsRestWorld.y / ref.y : 1 }
      }
      const apply = (t: number) => {
        if (!src) return
        retarget(mainNodes, gltf.scene, src, t, hipsRef, hipsScale)
        if (rawLines) {
          const a = rawLines.geometry.attributes.position as THREE_T.BufferAttribute
          rawEdges.forEach(([c, pr], i) => {
            c.getWorldPosition(tmpP)
            a.setXYZ(i * 2, tmpP.x, tmpP.y, tmpP.z)
            pr.getWorldPosition(tmpP)
            a.setXYZ(i * 2 + 1, tmpP.x, tmpP.y, tmpP.z)
          })
          a.needsUpdate = true
          rawLines.visible = P.current.raw
        }
      }

      let installs = 0
      const install = (s: Src, dur: number, name: string, opts: { glbScene?: THREE_T.Object3D; keepTime?: boolean; editable: boolean }) => {
        if (clipScene) scene.remove(clipScene)
        if (rawLines) scene.remove(rawLines)
        clipScene = null
        rawLines = null
        rawEdges = []
        src = s
        installs++
        duration = dur
        const frames = Math.max(2, Math.round(dur * FPS) + 1)
        // mean hips position over the clip = reference ("in place": only the sway/bob is applied)
        const hs = hipsStats(s, dur)
        hipsRef = hs.ref
        hipsScale = hs.scale
        // loop seam: how different first and last frame are (mean angle over body bones)
        const first = new Map<string, THREE_T.Quaternion>()
        s.prepare(0)
        for (const p of pairs) if (!p.finger && s.delta(p.name, gl)) first.set(p.name, gl.clone())
        s.prepare(dur)
        const angles: number[] = []
        for (const p of pairs) {
          const f0 = first.get(p.name)
          if (f0 && s.delta(p.name, gl)) angles.push((2 * Math.acos(Math.min(1, Math.abs(f0.dot(gl)))) * 180) / Math.PI)
        }
        const mean = angles.reduce((a, b) => a + b, 0) / (angles.length || 1)
        const max = Math.max(0, ...angles)
        if (opts.glbScene) {
          clipScene = opts.glbScene
          clipScene.position.x = 0.9
          scene.add(clipScene)
          clipScene.updateMatrixWorld(true)
          clipScene.traverse((o) => {
            if (o !== clipScene && o.parent && o.parent !== clipScene) rawEdges.push([o, o.parent])
          })
          const geo = new THREE.BufferGeometry()
          geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rawEdges.length * 6), 3))
          rawLines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xff5577, depthTest: false }))
          rawLines.renderOrder = 10
          rawLines.frustumCulled = false
          scene.add(rawLines)
        }
        timeRef.current = opts.keepTime ? Math.min(timeRef.current, dur) : 0
        setTime(timeRef.current)
        setInfo({
          name,
          duration: dur,
          frames,
          seamMax: max,
          seam: `${mean.toFixed(1)}° de media, ${max.toFixed(1)}° máx${mean < 2 ? ' (cierra bien)' : mean < 6 ? ' (se nota un poco)' : ' (no cierra: activa «Cerrar bucle»)'}`,
          bones: `${pairs.filter((p) => s.has(p.name)).length}/${pairs.length} huesos emparejados · ${opts.glbScene ? 'glb (poco fiable en brazos y piernas, usa .json)' : 'json'}`,
          editable: opts.editable,
        })
        setStatus('')
      }

      /** What the viewer draws: the clip with the scanner's fixes, or (before / after switch) without them. `edited` always keeps the real one (saved, sent to the web, scanned). */
      // ---- comparator: B avatar (clone of the mascot). Its clip is computed on edit (same debounce as rebuild), never per frame.
      let ghost: Ghost | null = null
      let gSrc: Src | null = null
      let gDur = 0
      let gHipsRef = new THREE.Vector3()
      let gHipsScale = 1
      let gClock = 0 // own clock for the «independiente» sync
      let gVer = 0 // bumps whenever the ghost's clip / look changes (forces a redraw)
      let gSeq = 0
      let gKey = ''
      let gRevive = false // the ghost was dropped because the tab hid / the web view opened: bring it back when the viewer shows again
      let baseId = 0
      const otherCache = new Map<string, Raw>()
      const dropGhost = () => {
        gSeq++
        if (ghost) {
          ghost.dispose()
          ghost = null
          need = true
        }
        gSrc = null
        gKey = ''
        gVer++
      }
      const wantGhost = () => C.current.mode !== 'off' && viewRef.current === 'anim' && !document.hidden && !!src
      const placeGhost = () => {
        if (!ghost) return
        const m = C.current.mode
        ghost.setLook(m === 'ghost' ? 'ghost' : 'real')
        ghost.root.position.x = m === 'side' ? SIDE_X : 0
        gVer++
        need = true
      }
      const ghostClip = async (): Promise<Raw | null> => {
        const c = C.current
        if (c.what === 'other') {
          if (!c.other) return null
          let d = otherCache.get(c.other)
          if (!d) {
            const r = (await (await fetch(c.other, { cache: 'no-store' })).json()) as Raw
            if (!r?.q) return null
            d = c.otherStage === 'baked' ? buildEdited(r, { ...DEFAULT_EDIT }, rest) : r // «ready» takes are already final
            otherCache.set(c.other, d)
          }
          return d
        }
        if (!baseData) return null
        if (c.what === 'orig') return buildEdited(baseData, { ...DEFAULT_EDIT }, rest)
        const b = buildEdited(baseData, { ...E.current, fixes: undefined }, rest)
        scaleFingers(b.q, b.frames, P.current.fingers)
        return b
      }
      const refreshGhost = async () => {
        if (!wantGhost()) {
          dropGhost()
          setCmpNote('')
          return
        }
        const c = C.current
        const key = `${c.what}|${c.other}|${baseId}`
        if (ghost && gSrc && key === gKey && c.what !== 'fixes') return placeGhost() // original / other clip do not depend on the edit
        const seq = ++gSeq
        let d: Raw | null = null
        try {
          d = await ghostClip()
        } catch {}
        if (seq !== gSeq || !wantGhost()) return
        if (!d) {
          dropGhost()
          setCmpNote(c.what === 'other' ? 'No se pudo cargar la animación B.' : 'Esta comparación necesita una toma .json abierta.')
          return
        }
        setCmpNote('')
        if (!ghost) ghost = createGhost(THREE, cloneSkinned, gltf.scene, mainNodes, scene)
        gSrc = fromJson(d)
        gDur = (d.frames - 1) / d.fps
        const hs = hipsStats(gSrc, gDur)
        gHipsRef = hs.ref
        gHipsScale = hs.scale
        gKey = key
        placeGhost()
      }
      const compare = () => {
        if (C.current.mode === 'off') {
          dropGhost()
          otherCache.clear()
          setCmpNote('')
        } else refreshGhost()
      }

      const shown = () => {
        if (C.current.mode !== 'off' || !P.current.before || !E.current.fixes?.length || !baseData) return edited!
        const b = buildEdited(baseData, { ...E.current, fixes: undefined }, rest)
        scaleFingers(b.q, b.frames, P.current.fingers)
        return b
      }
      const rebuild = () => {
        if (!baseData) return
        edited = buildEdited(baseData, E.current, rest)
        scaleFingers(edited.q, edited.frames, P.current.fingers)
        showFloor()
        setDiag(diagnose(edited, rest, edited.info))
        send()
        const sh = shown()
        install(fromJson(sh), (sh.frames - 1) / sh.fps, baseName, { keepTime: true, editable: true })
        refreshGhost()
      }

      const setBase = (d: Raw, name: string, keys?: Keys, params?: Partial<Edit>) => {
        baseData = d
        baseId++
        baseName = name
        E.current = { ...DEFAULT_EDIT, end: d.frames - 1, ...(params ?? {}), ...(keys ? { keys } : {}) }
        if (params) E.current = { ...E.current, legs: { ...DEFAULT_LEGS, ...(params.legs ?? {}) }, fingerFix: { ...DEFAULT_EDIT.fingerFix, ...(params.fingerFix ?? {}) } }
        setEdit(E.current)
        setBaseFrames(d.frames)
        setBaseBones(Object.keys(d.q))
        setSaveName(name.replace(/[^\w.+\- ]/g, '_'))
        setMsg('')
        edited = buildEdited(d, E.current, rest)
        scaleFingers(edited.q, edited.frames, P.current.fingers)
        showFloor()
        setDiag(diagnose(edited, rest, edited.info))
        send()
        install(fromJson(edited), (edited.frames - 1) / edited.fps, name, { editable: true })
        refreshGhost()
      }

      const loadBuffer = async (buf: ArrayBuffer, name: string, isJson: boolean) => {
        setStatus('cargando ' + name + '…')
        try {
          if (isJson) {
            const d = JSON.parse(new TextDecoder().decode(buf)) as Raw
            if (!d.q) throw new Error('no es una animación ya convertida (¿es una toma cruda sin procesar por Unity?)')
            // a clip saved with all its settings + its baked source: rebuild from the source so every adjustment (feet, floor, legs, keys…) comes back editable
            const ed0 = d.edit as { params?: Partial<Edit> & { fingers?: number }; src?: string } | undefined
            if (ed0?.params && ed0.src) {
              try {
                const rs = await fetch(ed0.src, { cache: 'no-store' })
                const src = rs.ok ? ((await rs.json()) as Raw) : null
                if (src?.q && src.frames) {
                  srcUrl = ed0.src
                  const { fingers, ...pr } = ed0.params
                  if (typeof fingers === 'number') set({ fingers })
                  setBase(src, name, undefined, pr)
                  return
                }
              } catch {}
            }
            // a clip saved by the studio carries its keys (already baked into q): take them back out so they are applied only once
            let keys = d.edit?.keys && keyedBones(d.edit.keys).length ? d.edit.keys : undefined
            const under = (d.edit as { under?: Record<string, number[]> } | undefined)?.under
            if (keys) {
              // override keys can't be inverted: put the original tracks back (or, if they weren't saved, drop those keys and keep the baked result)
              for (const b of overTargets(d.q, keys)) if (under?.[b]) d.q[b] = under[b]
              if (!under) keys = Object.fromEntries(Object.entries(keys).filter(([, v]) => !v.over))
              applyKeys(d.q, d.frames, keys, true)
              if (d.hips) applyHipsPos(d.hips, d.frames, keys, -1)
              if (!keyedBones(keys).length) keys = undefined
            }
            delete d.edit
            setBase(d, name, keys)
          } else {
            baseData = null
            baseId++
            const g = await loader.parseAsync(buf, '')
            const anim = g.animations[0]
            if (!anim) throw new Error('el .glb no trae animación')
            install(fromGlb(g.scene, anim), anim.duration, name, { glbScene: g.scene, editable: false })
            refreshGhost()
          }
        } catch (e) {
          setStatus('error: ' + (e as Error).message)
        }
      }

      const pack = (ed: Raw, keys?: Keys): Raw => {
        const q: Record<string, number[]> = {}
        for (const k in ed.q) q[k] = ed.q[k].map((v) => Math.round(v * 1e5) / 1e5)
        return { version: 2, fps: ed.fps, frames: ed.frames, hips: (ed.hips ?? []).map((v) => Math.round(v * 1e5) / 1e5), q, ...(keys && keyedBones(keys).length ? { edit: { keys } } : {}) }
      }
      const exportData = (): Raw | null => {
        if (!edited) return null
        const out = pack(edited, E.current.keys)
        const ks = E.current.keys
        if (srcUrl) {
          const { fixes: _f, ...pr } = E.current
          out.edit = { ...(out.edit ?? {}), params: { ...pr, fixes: E.current.fixes, fingers: P.current.fingers }, src: srcUrl }
        }
        if (ks && out.edit && baseData) {
          const ov = overTargets(edited.q, ks)
          if (ov.length) {
            const pre = buildEdited(baseData, { ...E.current, keys: undefined }, rest)
            const under: Record<string, number[]> = {}
            for (const b of ov) if (pre.q[b]) under[b] = pre.q[b].map((v) => Math.round(v * 1e5) / 1e5)
            ;(out.edit as Record<string, unknown>).under = under
          }
        }
        return out
      }
      const ch = new BroadcastChannel('animlab')
      let live = false // after "Esta animación en la web": every edit is pushed to the real site
      const send = () => live && (() => { try { ch.postMessage(edited ? pack(edited) : null) } catch {} })()
      const preview = (on: boolean) => {
        live = on
        try { ch.postMessage(on && edited ? pack(edited) : null) } catch {}
      }

      /** Diagnose every clip with and without the automatic leg fixes; optionally save the fixed versions to ready/. */
      const review = async (list: { name: string; url: string }[], save: boolean) => {
        const rows: Row[] = []
        for (const c of list) {
          const d = (await (await fetch(c.url, { cache: 'no-store' })).json()) as Raw
          if (!d.q) continue
          const e0: Edit = { ...DEFAULT_EDIT, end: d.frames - 1 }
          const b0 = buildEdited(d, e0, rest)
          const b1 = buildEdited(d, { ...e0, legs: { ...AUTO_LEGS } }, rest)
          rows.push({ name: c.name, before: diagnose(b0, rest, b0.info).issues, after: diagnose(b1, rest, b1.info).issues })
          if (save) await fetch('/lab/anim/save', { method: 'POST', body: JSON.stringify({ name: c.name.replace(/[^\w.+\- ]/g, '_'), data: pack(b1) }) })
        }
        return rows
      }

      api.current = {
        loadBuffer: (buf, name) => loadBuffer(buf, name.replace(/\.(json|glb)$/i, ''), /\.json$/i.test(name)),
        loadUrl: async (url, name) => ((srcUrl = /\/anim\/baked\//.test(url) ? url : ''), loadBuffer(await (await fetch(url, { cache: 'no-store' })).arrayBuffer(), name, /\.json$/i.test(url))),
        seek: (t) => {
          timeRef.current = Math.max(0, Math.min(duration, t))
          setTime(timeRef.current)
        },
        cam: (k) => cam(k),
        rebuild,
        exportData,
        review,
        preview,
        gizmo: setGizmo,
        rest: () => rest,
        pre: () => {
          const p = preData()
          return p ? { q: p.q, frames: p.frames } : null
        },
        // same path as a drag with the mouse (for tests): snapshot, solve, anchors
        ikDrag: (mode, side, f, target) => {
          if (!ikBegin(f)) return null
          const r = ikMove(mode, side, new THREE.Vector3(...target))
          ikEnd()
          return r
        },
        compare,
        scan: () => {
          if (!baseData || !edited) return null
          const e = E.current
          const loop = P.current.loop || e.loop
          const bf = buildEdited(baseData, { ...e, fixes: undefined }, rest)
          return {
            before: scanClip(bf, rest, { loop, sitting: bf.info.sitting, plant: e.legs.plant }),
            after: scanClip(edited, rest, { loop, sitting: edited.info.sitting, plant: effEdit(e).legs.plant }),
          }
        },
        suggestFloor: () => (baseData ? suggestFloor(baseData, E.current, rest) : null),
        findLoop: () => (baseData ? findLoop(baseData, E.current.start, E.current.end < 0 ? baseData.frames - 1 : E.current.end) : null),
      }
      setStatus('elige una animación')
      ;(window as unknown as { __animLab?: unknown }).__animLab = { pairs, api: api.current, THREE, rest, buildEdited, legSeries, findLoop, DEFAULT_EDIT, AUTO_LEGS, E, P, timeRef, keyAt, setKey, removeKey, moveKey, applyKeys, proxy, tc, PoseLib, solveTwoBone, solveLook, limbOf, bonePos, wristPos, scanClip, effEdit, applyFixes, scene, renderer, ghostState: () => ({ ghost, gDur, gKey, gVer }) }

      const onResize = () => {
        need = true
        renderer.setSize(W(), H(), false)
        camera.aspect = W() / H()
        camera.updateProjectionMatrix()
      }
      window.addEventListener('resize', onResize)
      let last = performance.now()
      let acc = 0
      let appliedKey = ''
      let need = true
      controls.addEventListener('change', () => (need = true))
      const frame = () => {
        // the other viewport is showing: this one sleeps (two live WebGL scenes at once is what made it lag)
        if (viewRef.current === 'web' || document.hidden) {
          if (ghost) {
            dropGhost() // the comparator only lives while the 3D viewer is on screen
            gRevive = true
          }
          last = performance.now()
          need = true
          raf = requestAnimationFrame(frame)
          return
        }
        const now = performance.now()
        const dt = (now - last) / 1000
        last = now
        if (src && duration > 0) {
          if (P.current.playing) {
            let t = timeRef.current + dt * P.current.speed
            if (t > duration) t = P.current.loop ? t % duration : duration
            if (t >= duration && !P.current.loop) P.current.playing = false
            timeRef.current = t
            acc += dt
            if (acc > 0.12) {
              acc = 0
              setTime(t)
            }
            if (ghost && gDur > 0) gClock = (gClock + dt * P.current.speed) % gDur
          }
          if (gRevive && wantGhost()) {
            gRevive = false
            refreshGhost()
          }
          // comparator: time of A (main) and B (ghost) according to the sync mode
          let tA = timeRef.current
          let tg = 0
          const cg = ghost && gSrc ? gSrc : null
          if (cg) {
            const sy = C.current.sync
            if (sy === 'short') {
              const L = Math.min(duration, gDur)
              if (L > 0 && tA > L) tA = P.current.loop ? tA % L : L
              tg = tA
            } else if (sy === 'sec') tg = gDur > 0 && tA > gDur ? tA % gDur : tA
            else if (sy === 'frame') tg = Math.min(tA, gDur)
            else tg = gClock
          }
          // paused and nothing changed: skip the retarget and the draw
          const key = `${tA}|${P.current.fingers}|${P.current.raw}|${installs}|${cg ? `${gVer}|${tg}` : ''}`
          if (key !== appliedKey) {
            appliedKey = key
            apply(tA)
            if (cg && ghost) retarget(ghost.nodes, ghost.root, cg, tg, gHipsRef, gHipsScale)
            updSkel()
            placeGizmo()
            need = true
          }
        } else if (!P.current.raw === skel.visible) {
          updSkel()
          need = true
        }
        if (controls.update()) need = true
        if (need) {
          need = false
          if (ghost && C.current.mode === 'curtain') {
            // curtain: left half = A, right half = B (two scissored passes; the skeleton / gizmo overlays belong to A)
            const w = W()
            const h = H()
            const overlays = [skel, joints, tcRoot]
            const vis = overlays.map((o) => o.visible)
            renderer.setScissorTest(true)
            ghost.root.visible = false
            renderer.setScissor(0, 0, w / 2, h)
            renderer.render(scene, camera)
            ghost.root.visible = true
            gltf.scene.visible = false
            overlays.forEach((o) => (o.visible = false))
            renderer.setScissor(w / 2, 0, w / 2, h)
            renderer.render(scene, camera)
            gltf.scene.visible = true
            overlays.forEach((o, i) => (o.visible = vis[i]))
            renderer.setScissorTest(false)
          } else renderer.render(scene, camera)
        }
        raf = requestAnimationFrame(frame)
      }
      frame()
      const onVis = () => {
        if (document.hidden && ghost) {
          dropGhost()
          gRevive = true
        }
      }
      document.addEventListener('visibilitychange', onVis)
      cleanup = () => {
        document.removeEventListener('visibilitychange', onVis)
        dropGhost()
        ch.close()
        cancelAnimationFrame(raf)
        window.removeEventListener('resize', onResize)
        tc.dispose()
        controls.dispose()
        renderer.dispose()
        renderer.domElement.remove()
      }
    })()
    return () => {
      disposed = true
      cleanup()
    }
  }, [])

  // keyboard: space = play/pause, arrows = one frame
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return
      if (e.code === 'Space') {
        e.preventDefault()
        set({ playing: !P.current.playing })
      }
      if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
        set({ playing: false })
        api.current?.seek(timeRef.current + (e.code === 'ArrowRight' ? 1 : -1) / FPS)
      }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])

  // keyframes: gizmo on the chosen bone + shortcuts (K = add key, Delete = remove the selected key)
  const kfKeys = useRef<{ add: () => void; del: () => void; mode: (m: GMode) => void }>({ add: () => {}, del: () => {}, mode: () => {} })
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.code === 'KeyK') kfKeys.current.add()
      if (e.code === 'Delete') kfKeys.current.del()
      if (e.code === 'KeyG') kfKeys.current.mode('hand') // G = mover mano (IK), R = rotar hueso
      if (e.code === 'KeyR') kfKeys.current.mode('rotate')
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])

  const handleFile = async (f: File) => {
    if (/\.glb$/i.test(f.name)) return api.current?.loadBuffer(await f.arrayBuffer(), f.name)
    const text = await f.text()
    if (text.slice(0, 4096).includes('"curves"')) {
      const name = f.name.replace(/\.json$/i, '')
      const r = await fetch('/lab/anim/upload?name=' + encodeURIComponent(name), { method: 'POST', body: text })
      setMsg(r.ok ? `«${name}» subida. Unity la convierte en unos segundos (debe estar abierto con el avatar).` : 'Error al subir: ' + ((await r.json()).error ?? r.status))
      refreshList()
    } else {
      api.current?.loadBuffer(new TextEncoder().encode(text).buffer as ArrayBuffer, f.name)
    }
  }
  const onDrop = async (e: React.DragEvent) => {
    e.preventDefault()
    setDrag(false)
    for (const f of Array.from(e.dataTransfer.files)) await handleFile(f)
  }

  saveNameRef.current = saveName
  const save = async () => {
    const data = api.current?.exportData()
    if (!data) return
    const r = await fetch('/lab/anim/save', { method: 'POST', body: JSON.stringify({ name: saveName, data }) })
    const j = (await r.json().catch(() => null)) as { path?: string; error?: string } | null // an empty body = the dev server was restarting / crashed
    setMsg(r.ok && j ? `Guardado en ${j.path} (${data.frames} fotogramas)` : `Error al guardar (HTTP ${r.status}${j?.error ? ': ' + j.error : ': sin respuesta, ¿el servidor se reinició? Vuelve a pulsar «Guardar ahora»'})`)
    refreshList()
  }

  const dur = info?.duration ?? 0
  const kfFrames = info?.frames ?? 0
  const kfBones = BONE_LIST.filter((b) => baseBones.includes(b)).flatMap((b) => (b === 'Hips' ? ['Hips', 'HipsPos'] : [b]))
  const kfActive = kfBones.includes(kfBone) ? kfBone : kfBones[0] ?? ''
  /** New keys made in the timeline / gizmo are permanent and override the clip's motion (the key pose is exactly what you set) unless that bone already had additive keys. */
  const keyNew = (keys: Keys | undefined, b: string, f: number, v: [number, number, number]): Keys => {
    const k = setKey(keys, b, f, v)
    if (b === 'HipsPos') return k // a position offset: plain keys over time, never a whole-clip constant
    return keys?.[b]?.k.length ? k : { ...k, [b]: { ...k[b], over: true, perm: true } } // new keys: whole-clip (permanent) by default; untick «Permanente» for a timed key
  }
  const kfCount = keyedBones(edit.keys).length
  const canKey = !!info?.editable && !!kfActive
  const curFrame = Math.max(0, Math.min(kfFrames - 1, Math.round(time * FPS)))
  const addKey = () => {
    if (!canKey) return
    const f = Math.max(0, Math.min(kfFrames - 1, Math.round(timeRef.current * FPS)))
    upEdit({ keys: keyNew(E.current.keys, kfActive, f, keyAt(E.current.keys, kfActive, f)) })
    setSelKey(f)
  }
  const delKey = () => {
    if (!canKey || selKey === null) return
    upEdit({ keys: removeKey(E.current.keys, kfActive, selKey) })
    setSelKey(null)
  }
  // ---- pose retouch: copy / paste / mirror / hold / saved poses. Everything becomes keys at the current frame (the clip is never overwritten)
  const nowF = () => Math.max(0, Math.min(kfFrames - 1, Math.round(timeRef.current * FPS)))
  const poseCtx = () => {
    const p = api.current?.pre()
    return p ? { ...p, T: topo(Object.keys(p.q)) } : null
  }
  const gLabel = (g: Group) => GROUPS.find((x) => x[0] === g)?.[1].toLowerCase() ?? g
  /** Local pose of frame f (keys included) for the bones of the group. */
  const grabPose = (g: Group, f: number) => {
    const c = poseCtx()
    return c ? poseOf(poseAt(baseAt(c.q, f), c.T, E.current.keys, f), c.T, c.T.order.filter((b) => inGroup(g, b))) : null
  }
  const applyPose = (pose: Pose, g: Group, label: string) => {
    const c = poseCtx()
    if (!c || !canKey) return
    const f = nowF()
    const r = writePose(baseAt(c.q, f), c.T, E.current.keys, f, pose, (b) => inGroup(g, b))
    if (!r.changed.length) return setPoseMsg('Ya estaba así: no hay nada que cambiar en ese fotograma.')
    upEdit({ keys: zone.on ? addZone(r.keys, r.changed, f, c.frames, zone.n) : r.keys })
    setSelKey(f)
    setPoseMsg(`${label} en el fotograma ${f}: ${r.changed.length} hueso${r.changed.length > 1 ? 's' : ''} con clave nueva${zone.on ? ` (zona ±${zone.n})` : ''}.`)
  }
  const copyPose = () => {
    const pose = grabPose(pGroup, nowF())
    if (!pose) return
    setClipPose({ pose, f: nowF(), group: pGroup })
    setPoseMsg(`Copiada la pose del fotograma ${nowF()} (${gLabel(pGroup)}). Ve a otro fotograma y pégala.`)
  }
  const mirrorNow = (from: 'Left' | 'Right') => {
    const pose = grabPose('all', nowF())
    if (pose) applyPose(mirrorPose(pose, from), pGroup, `Espejado ${from === 'Left' ? 'izq. → der.' : 'der. → izq.'}`)
  }
  const doHold = () => {
    const c = poseCtx()
    if (!c || !canKey) return
    const a = Math.max(0, Math.min(kfFrames - 1, hold.a))
    const b = Math.max(a, Math.min(kfFrames - 1, hold.b))
    const bones = c.T.order.filter((x) => inGroup(pGroup, x))
    upEdit({ keys: holdKeys(c.q, c.frames, E.current.keys, a, b, bones, { fi: hold.fi, fo: hold.fo, space: hold.space }) })
    setPoseMsg(`Pose del fotograma ${a} mantenida hasta el ${b} (${gLabel(pGroup)}, fundido ${hold.fi}/${hold.fo}).`)
  }
  const keysHere = (f: number) => keyedBones(E.current.keys).filter((b) => E.current.keys![b].k.some((k) => k.f === f))
  const zoneNow = (all: boolean) => {
    const f = all ? nowF() : selKey
    if (f === null || !info) return
    const bones = all ? keysHere(f) : [kfActive]
    upEdit({ keys: addZone(E.current.keys, bones, f, info.frames, zone.n) })
    setPoseMsg(`Zona acotada a ±${zone.n} fotogramas en ${bones.length} hueso${bones.length === 1 ? '' : 's'}.`)
  }
  const savePose = () => {
    const pose = grabPose(pGroup, nowF())
    if (!pose || !Object.keys(pose).length) return
    const name = poseName.trim() || `Pose ${userPoses.length + 1}`
    const l = [...userPoses, { id: `p${Date.now().toString(36)}`, name, pose: roundPose(pose), t: Date.now() }]
    setUserPoses(l)
    storePoses(l)
    setPoseName('')
    setPoseMsg(`Pose «${name}» guardada en este navegador (${gLabel(pGroup)}).`)
  }
  /** «Mover»: hips position for Cadera, the hand or foot of the limb for an arm / leg bone. */
  const pickMove = () => {
    if (kfActive === 'Hips' || kfActive === 'HipsPos') { setKfBone('HipsPos'); setGMode('hips') }
    else {
      if (!LIMB_RE.test(kfActive) && kfBones.includes(`${ikSide}Hand`)) setKfBone(`${ikSide}Hand`)
      setGMode(/(UpperLeg|LowerLeg|Foot|Toes)$/.test(kfActive) ? 'foot' : 'hand')
    }
    setGizmoOn(true)
  }
  const pickRotate = () => { if (kfBone === 'HipsPos') setKfBone('Hips'); setGMode('rotate'); setGizmoOn(true) }
  kfKeys.current = { add: addKey, del: delKey, mode: (m) => { if (canKey && view === 'anim' && !full) { if (m === 'hand') pickMove(); else if (m === 'rotate') pickRotate(); else { setGMode(m); setGizmoOn(true) } } } }
  useEffect(() => setSelKey(null), [kfActive, clipName])
  // the bone the gizmo sits on: the chosen one (rotate) or the end of the limb / the head (IK modes)
  const gizBone = gMode === 'hips' ? 'Hips' : gMode === 'rotate' ? (kfActive === 'HipsPos' ? 'Hips' : kfActive) : gMode === 'hand' ? `${ikSide}Hand` : gMode === 'foot' ? `${ikSide}Foot` : 'Head'
  const gizOk = (gMode === 'hips' ? kfActive === 'HipsPos' : kfBones.includes(gizBone)) && ((gMode !== 'hand' && gMode !== 'foot') || LIMB_RE.test(kfActive)) && (gMode !== 'hand' || kfBones.includes(`${ikSide}LowerArm`)) && (gMode !== 'foot' || kfBones.includes(`${ikSide}LowerLeg`)) && (gMode !== 'look' || kfBones.includes('Neck'))
  useEffect(() => {
    api.current?.gizmo(canKey && gizmoOn && gizOk && view === 'anim' && !full ? gizBone : null, gMode)
    setIkNote('')
  }, [canKey, gizmoOn, gizOk, gizBone, gMode, view, full, clipName])
  // the timeline shows the keys of the bone the gizmo writes on (the hand / foot / head in the IK modes) and the side follows the chosen bone
  // the gizmo follows the bone picked in the timeline dropdown (it no longer overwrites it)
  useEffect(() => { const m = /^(Left|Right)/.exec(kfBone); if (m && m[1] !== ikSide && gMode === 'rotate') setIkSide(m[1] as 'Left' | 'Right') }, [kfBone])
  // "Mover": the gizmo follows the bone picked in the timeline: HipsPos → moves the hips, arm bones → hand, leg bones → foot
  useEffect(() => {
    if (kfActive === 'HipsPos') { if (gMode !== 'hips') setGMode('hips'); return }
    const m = LIMB_RE.exec(kfActive)
    if (gMode === 'hips') { setGMode(m ? (/Leg|Foot|Toes/.test(m[2]) ? 'foot' : 'hand') : 'rotate'); if (m) setIkSide(m[1] as 'Left' | 'Right'); return }
    if ((gMode !== 'hand' && gMode !== 'foot') || !m) return
    setGMode(/Leg|Foot|Toes/.test(m[2]) ? 'foot' : 'hand')
    setIkSide(m[1] as 'Left' | 'Right')
  }, [kfActive])
  useEffect(() => { setSeeds([]); api.current && info?.editable && setSeeds(seedPoses(api.current.rest())) }, [clipName])
  const frameNo = Math.round(time * FPS)
  const rangeEnd = edit.end < 0 ? Math.max(0, baseFrames - 1) : edit.end

  const tabs = [
    ['anims', 'Animaciones'],
    ['edit', 'Editar'],
    ['scan', 'Revisar'],
    ['legs', 'Piernas'],
    ['places', 'Lugares'],
    ['phys', 'Física'],
  ] as const
  const isReady = (name: string) => flags === null || flags.includes(name)
  // where each clip is used on the site (clip -> slot keys `pose` / `pose@action`), and exact copies (same stage + content hash)
  const usedBy = useMemo(() => {
    const m: Record<string, string[]> = {}
    for (const [k, sl] of Object.entries(slots)) for (const v of sl.variants) if (v.clip && !(m[v.clip] ??= []).includes(k)) m[v.clip].push(k)
    return m
  }, [slots])
  const dupsOf = useMemo(() => {
    const g: Record<string, string[]> = {}
    for (const c of clips) if (c.hash && c.stage === 'ready') (g[c.hash] ??= []).push(c.name) // ready only: a baked copy shares the name and would overwrite its entry
    const m: Record<string, string[]> = {}
    for (const names of Object.values(g)) if (names.length > 1) for (const n of names) m[n] = names.filter((x) => x !== n)
    return m
  }, [clips])
  const readyClips = clips.filter((c) => c.stage === 'ready' && isReady(c.name))
  const curReady = isReady(saveName) && clips.some((c) => c.stage === 'ready' && c.name === saveName)
  /** Mark / unmark by hand. Marking the clip being edited saves it first if it has no saved version yet. */
  const setReady = async (name: string, on: boolean) => {
    if (on && !clips.some((c) => c.stage === 'ready' && c.name === name) && (name === saveName || name === clipName)) {
      const data = api.current?.exportData()
      if (data) {
        const r = await fetch('/lab/anim/save', { method: 'POST', body: JSON.stringify({ name, data }) })
        if (!r.ok) { const j = (await r.json().catch(() => null)) as { error?: string } | null; setMsg(`No se pudo marcar «${name}»: ${j?.error ?? 'error al guardar'}`); return }
      }
    }
    await fetch('/lab/anim/flag', { method: 'POST', body: JSON.stringify({ name, ready: on }) })
    refreshList()
  }
  const [fixMsg, setFixMsg] = useState('')
  /** Applies the finger limits to every already-saved clip (they were saved before the fix existed). */
  const fixAllFingers = async () => {
    setFixMsg('Reparando…')
    let n = 0
    let fixed = 0
    for (const c of clips.filter((c) => c.stage === 'ready' && c.url.endsWith('.json'))) {
      const d = await fetch(c.url, { cache: 'no-store' }).then((r) => r.json()).catch(() => null)
      if (!d?.q) continue
      if (repairDetachedFingers(d.q, d.frames, true)) fixed++
      await fetch('/lab/anim/save', { method: 'POST', body: JSON.stringify({ name: c.name, data: d }) })
      n++
    }
    setFixMsg(`Listo: ${n} animaciones guardadas con las manos relajadas.`)
  }
  const warns = diag?.issues.filter((i) => i.level === 'warn').length ?? 0
  const isOpen = (id: string, def: boolean) => openSec[id] ?? def
  const toggleSec = (id: string, def: boolean) => setOpenSec((s) => ({ ...s, [id]: !(s[id] ?? def) }))
  const trimC = edit.start !== 0 || rangeEnd !== baseFrames - 1
  const resetTrim = () => upEdit({ start: 0, end: baseFrames - 1, loop: false, loopN: 10 })
  const legsCorr = edit.legs.knee !== 0 || edit.legs.twistMax !== 0 || edit.legs.smooth !== 0 || (edit.legs.calm ?? 0) !== 0
  const legsFeet = edit.legs.plant || (edit.legs.glue ?? 0) > 0 || !!edit.legs.floorOn || edit.legs.flat !== undefined || edit.legs.plantTol !== DEFAULT_LEGS.plantTol
  const legsAny = legsCorr || legsFeet || edit.hipsY !== 'auto' || edit.ground !== 'auto'
  const resetLegs = () => upEdit({ legs: { ...DEFAULT_LEGS }, hipsY: 'auto', ground: 'auto' })
  const changedCount = [trimC || edit.loop, edit.smooth !== 0 || edit.hips !== 'lock', Object.keys(edit.bones).length > 0, params.fingers !== 1 || edit.fingerFix.on, legsAny, kfCount > 0, (edit.fixes?.length ?? 0) > 0].filter(Boolean).length
  const resetAll = () => {
    if (!window.confirm('¿Volver todos los ajustes de esta animación a como se abrió?')) return
    upEdit({ ...DEFAULT_EDIT, end: baseFrames - 1, legs: { ...DEFAULT_LEGS }, bones: {}, keys: undefined, fixes: undefined, fingerFix: { ...DEFAULT_EDIT.fingerFix } })
    set({ fingers: 1, before: false })
    setLoopMsg(null)
  }
  // ---- scanner («Revisar»)
  const [scan, setScan] = useState<{ before: ScanResult; after: ScanResult } | null>(null)
  const fixSeq = useRef(0)
  const doScan = () => setScan(api.current?.scan() ?? null)
  useEffect(() => setScan(null), [clipName])
  useEffect(() => {
    if (!scan) return
    const t = setTimeout(doScan, 350)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editRaw, params.fingers, params.loop]) // re-scan after every edit once the first scan has been asked for
  const newFix = (inc: Incident): Fix | null => {
    if (!inc.fix) return null
    const fx: Fix = { ...inc.fix, id: `${inc.id}#${fixSeq.current++}` }
    if (fx.kind === 'loop') {
      const f = api.current?.findLoop()
      if (!f) return null
      return { ...fx, label: `Cerrar el bucle (${f.before.toFixed(1)}° → ${f.after.toFixed(1)}°)`, edit: { start: f.start, end: f.end, loop: true, loopN: f.after < 1.5 ? 4 : Math.max(6, Math.min(40, Math.round(6 + f.after))) } }
    }
    return fx
  }
  const addFixes = (l: Fix[]) => l.length && upEdit({ fixes: [...(E.current.fixes ?? []), ...l] })
  const undoFix = (id: string) => {
    const l = (E.current.fixes ?? []).filter((x) => x.id !== id)
    upEdit({ fixes: l.length ? l : undefined })
  }
  const viewInc = (inc: Incident) => {
    setView('anim')
    setFull(false)
    set({ playing: false })
    api.current?.seek(inc.f0 / FPS)
    const b = inc.bones.find((x) => /Hand$/.test(x) && kfBones.includes(x)) ?? inc.bones.find((x) => kfBones.includes(x))
    if (b) { setKfBone(b); setGizmoOn(true) }
    api.current?.cam(inc.cat === 'cabeza' ? 'head' : inc.cat === 'pies' ? 'legs' : 'q3')
  }
  const safeIncs = scan?.after.issues.filter((i) => i.fix?.safe) ?? []
  const nothing = (
    <div className="empty">Elige una animación en la <b>Biblioteca</b> (abajo) para poder editarla.</div>
  )

  return (
    <div
      className="al"
      style={{ display: 'grid', gridTemplateColumns: `minmax(0,1fr) ${sideW}px`, gridTemplateRows: 'minmax(0,1fr) auto', height: '100vh' }}
      onDragOver={(e) => {
        e.preventDefault()
        setDrag(true)
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={onDrop}
    >
      <style>{CSS}</style>

      {/* ---------- left: animation viewport / real web, switched like tabs (the layout around them never moves) ---------- */}
      <div style={{ position: 'relative', minWidth: 0 }}>
        <div ref={host} style={{ position: 'absolute', inset: 0 }} />

        <div className="float row" style={{ top: 12, left: 12, zIndex: 70 }}>
          <button className={`btn sm ${view === 'anim' ? 'on' : ''}`} onClick={() => { setView('anim'); setFull(false) }}>🎬 Animación</button>
          <button className={`btn sm ${view === 'web' ? 'on' : ''}`} onClick={() => setView('web')}>🌐 Web real</button>
        </div>

        {view === 'anim' && (
          <>
            {canKey && (
              <div className="float" style={{ top: 12, right: 12, zIndex: 70, display: 'flex', flexDirection: 'column', gap: 5, alignItems: 'flex-end' }}>
                <div className="row" style={{ gap: 4 }}>
                  {([['rotate', 'Rotar', 'Rota el hueso elegido en la línea de tiempo (R)'], ['move', 'Mover', 'Arrastra la mano o el pie (según el hueso elegido) o la cadera (Cadera · posición): el brazo o la pierna se resuelven solos (G)'], ['look', 'Mirada', 'Arrastra un punto y la cabeza mira hacia él']] as const).map(([m, l, t]) => (
                    <button key={m} className={`btn sm ${(m === 'move' ? gMode === 'hand' || gMode === 'foot' || gMode === 'hips' : gMode === m) && gizmoOn ? 'on' : ''}`} title={t} onClick={() => (m === 'move' ? pickMove() : m === 'rotate' ? pickRotate() : (setGMode(m), setGizmoOn(true)))}>{l}</button>
                  ))}
                  {(gMode === 'hand' || gMode === 'foot') && (
                    <button className="btn sm" title="Con qué lado trabajas: pulsa para cambiar" onClick={() => setIkSide(ikSide === 'Left' ? 'Right' : 'Left')}>{ikSide === 'Left' ? '⟵ Izq.' : 'Der. ⟶'}</button>
                  )}
                  <details className="tlo vo">
                    <summary className="btn sm" title="Más opciones del gizmo">⚙</summary>
                    <div className="tlo-pop">
                      {(gMode === 'hand' || gMode === 'foot') && (
                        <label title={gMode === 'hand' ? 'La mano conserva su giro en el mundo en vez de girar con el antebrazo' : 'El pie conserva su orientación (apoyado) mientras la pierna se mueve'}><input type="checkbox" checked={endWorld[gMode]} onChange={(e) => setEndWorld({ ...endWorld, [gMode]: e.target.checked })} /> {gMode === 'hand' ? 'Mantener la mano fija' : 'Mantener el pie fijo'}</label>
                      )}
                      <label title="Cada clave nueva se acompaña de claves a 0 antes y después, para que el retoque no se arrastre al resto del clip"><input type="checkbox" checked={zone.on} onChange={(e) => setZone({ ...zone, on: e.target.checked })} /> Retocar solo cerca de la clave (±{zone.n} fotogramas)</label>
                    </div>
                  </details>
                </div>
                {!gizOk && gMode !== 'rotate' && <span style={{ color: 'var(--warn)', fontSize: 12 }}>{(gMode === 'hand' || gMode === 'foot') && !LIMB_RE.test(kfActive) && kfActive !== 'HipsPos' ? 'Mover funciona con brazos, piernas y «Cadera · posición»: elige uno en el selector de abajo.' : 'Este clip no trae los huesos necesarios.'}</span>}
                {ikNote && <span style={{ color: 'var(--warn)', fontSize: 12 }}>{ikNote}</span>}
              </div>
            )}
            <div className="float row" style={{ top: 58, left: 12 }}>
              <select value="" title="Cambia la cámara del visor" onChange={(e) => { if (e.target.value) api.current?.cam(e.target.value as 'front') }}>
                <option value="">Cámara…</option>
                {(['front', 'side', 'q3', 'head', 'legs'] as const).map((k) => <option key={k} value={k}>{{ front: 'Frente', side: 'Lado', q3: '3/4', head: 'Cara', legs: 'Piernas' }[k]}</option>)}
              </select>
              <label className="dim" title="Dibuja los huesos del modelo y sus articulaciones">
                <input type="checkbox" checked={params.raw} onChange={(e) => set({ raw: e.target.checked })} /> Esqueleto
              </label>
              <button className={`btn sm ${cmp.mode !== 'off' ? 'on' : ''}`} title="Ver a la vez dos versiones de la animación" onClick={() => setCmp({ mode: cmp.mode === 'off' ? 'ghost' : 'off' })}>Comparar</button>
            </div>
            {cmp.mode !== 'off' && (
              <div className="float row" style={{ top: 104, left: 12, flexWrap: 'wrap', maxWidth: 'calc(100% - 24px)' }}>
                <select value={cmp.what} onChange={(e) => setCmp({ what: e.target.value as Cmp['what'] })} title="Qué se compara con el avatar principal (A)">
                  <option value="orig">Original ↔ Editado</option>
                  <option value="fixes">Sin arreglos ↔ Con arreglos</option>
                  <option value="other">Otra animación…</option>
                </select>
                {cmp.what === 'other' && (
                  <select
                    value={cmp.other}
                    onChange={(e) => { const c = clips.find((x) => x.url === e.target.value); setCmp({ other: e.target.value, otherStage: c?.stage ?? 'ready' }) }}
                    style={{ maxWidth: 190 }}
                    title="Animación B"
                  >
                    <option value="">elige B…</option>
                    {clips.filter((c) => c.url.endsWith('.json')).map((c) => <option key={c.url} value={c.url}>{c.name} ({c.stage === 'ready' ? 'lista' : 'cruda'})</option>)}
                  </select>
                )}
                <select value={cmp.mode} onChange={(e) => setCmp({ mode: e.target.value as Cmp['mode'] })} title="Cómo se ven las dos">
                  <option value="ghost">Fantasma</option>
                  <option value="side">Lado a lado</option>
                  <option value="curtain">Cortina</option>
                </select>
                <span className="dim" style={{ whiteSpace: 'nowrap' }}>
                  <b style={{ color: 'var(--ink)' }}>●</b> A {cmp.what === 'orig' ? 'Editado' : cmp.what === 'fixes' ? 'Con arreglos' : (clipName ?? 'abierta')}{' '}
                  <b style={{ color: '#ff9b5a' }}>●</b> B {cmp.what === 'orig' ? 'Original' : cmp.what === 'fixes' ? 'Sin arreglos' : (clips.find((c) => c.url === cmp.other)?.name ?? '—')}
                  {cmp.mode === 'side' && ' · B a la derecha'}{cmp.mode === 'curtain' && ' · A izq. / B der.'}{cmp.mode === 'ghost' && ' · B semitransparente'}
                </span>
                {cmpNote && <span style={{ color: 'var(--warn)' }}>{cmpNote}</span>}
              </div>
            )}
            {cmp.mode === 'curtain' && <div style={{ position: 'absolute', top: 0, bottom: 0, left: '50%', width: 2, background: '#ff9b5a', opacity: 0.7, pointerEvents: 'none' }} />}
            {status && <div className="dim" style={{ position: 'absolute', top: cmp.mode !== 'off' ? 150 : 104, left: 14 }}>{status}</div>}
            {params.before && <div className="float" style={{ top: 58, right: 12, color: 'var(--warn)', fontWeight: 650 }}>ANTES · sin los arreglos del escáner</div>}
            <div className="float" style={{ left: 12, right: 12, bottom: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {canKey && (
                <Timeline
                  bones={kfBones}
                  bone={kfActive}
                  onBone={setKfBone}
                  label={boneLabel}
                  keys={edit.keys}
                  frames={kfFrames}
                  frame={curFrame}
                  selKey={selKey}
                  onSelKey={setSelKey}
                  onSeek={(f) => { set({ playing: false }); api.current?.seek(f / FPS) }}
                  onAdd={addKey}
                  onDelete={delKey}
                  onClear={() => { upEdit({ keys: (() => { const k = { ...E.current.keys }; delete k[kfActive]; return k })() }); setSelKey(null) }}
                  onMove={(from, to) => upEdit({ keys: moveKey(E.current.keys, kfActive, from, to) })}
                  bands={scan?.after.issues.filter((i) => i.sev !== 'info' && i.kind !== 'float').map((i) => ({ f0: i.f0, f1: i.f1, sev: i.sev, title: i.text }))}
                  gizmo={gizmoOn}
                  onGizmo={setGizmoOn}
                  follow={edit.keys?.[kfActive]?.follow ?? true}
                  over={edit.keys?.[kfActive]?.over ?? false}
                  perm={edit.keys?.[kfActive]?.perm ?? false}
                  onOver={(v) => { const b = E.current.keys?.[kfActive]; if (b) upEdit({ keys: { ...E.current.keys, [kfActive]: { ...b, over: v } } }) }}
                  fade={edit.keys?.[kfActive]?.fade ?? 3}
                  onPerm={(v) => { const b = E.current.keys?.[kfActive]; if (b) upEdit({ keys: { ...E.current.keys, [kfActive]: { ...b, perm: v } } }) }}
                  onFade={(v) => { const b = E.current.keys?.[kfActive]; if (b) upEdit({ keys: { ...E.current.keys, [kfActive]: { ...b, fade: v } } }) }}
                  onFollow={(v) => { const b = E.current.keys?.[kfActive]; if (b) upEdit({ keys: { ...E.current.keys, [kfActive]: { ...b, follow: v } } }) }}
                />
              )}
              {!canKey && <input type="range" min={0} max={dur || 1} step={1 / FPS} value={time} onChange={(e) => { set({ playing: false }); api.current?.seek(+e.target.value) }} />}
              <div className="row">
                <button className="btn pri sm" style={{ width: 84 }} onClick={() => set({ playing: !params.playing })}>{params.playing ? '⏸ Pausa' : '▶ Play'}</button>
                <button className="btn sm" title="Un fotograma atrás (←)" onClick={() => { set({ playing: false }); api.current?.seek(time - 1 / FPS) }}>◀</button>
                <button className="btn sm" title="Un fotograma adelante (→)" onClick={() => { set({ playing: false }); api.current?.seek(time + 1 / FPS) }}>▶</button>
                <span className="dim grow" title="Tiempo y fotograma actuales" style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{time.toFixed(2)} / {dur.toFixed(2)} s · {frameNo}/{Math.round(dur * FPS)}</span>
                <select value={params.speed} onChange={(e) => set({ speed: +e.target.value })}>
                  {[0.1, 0.25, 0.5, 1, 1.5, 2].map((s) => <option key={s} value={s}>{s}×</option>)}
                </select>
                <label><input type="checkbox" checked={params.loop} onChange={(e) => set({ loop: e.target.checked })} /> bucle</label>
              </div>
            </div>
          </>
        )}

        {/* the web layer stays mounted (so the page keeps its state); only shown on the Web tab, or as a popup over everything */}
        <div
          ref={wrap}
          style={full
            ? { position: 'fixed', inset: 0, zIndex: 60, background: '#000' }
            : { position: 'absolute', inset: 0, zIndex: view === 'web' ? 5 : 0, display: view === 'web' ? 'block' : 'none', background: '#000' }}
        >
          <iframe
            key={reload}
            name="animlab"
            src={route}
            onLoad={() => {
              glassOn.current = false
              for (const ms of [0, 3000, 8000, 15000]) setTimeout(() => { postBc({ sleep: !webOnRef.current }); postBc({ floor: floorMsg.current }); if (frozenRef.current) postBc({ freeze: true }); const lh = loadLabHair(); postBc({ hair: lh.tune }); postBc({ quality: lh.quality }); if (lh.debug) postBc({ hairDebug: true }) }, ms)
              if (pendingMsgs.current) {
                const ms = pendingMsgs.current
                pendingMsgs.current = null
                sendMsgs(ms, 4500)
              }
              if (pending.current) {
                const p = pending.current
                pending.current = ''
                const g = pendingGlass.current
                setTimeout(() => sendPose(p, pendingVar.current, g), 4500)
              }
            }}
            style={{ width: vw, height: wsize.h / scale, border: 0, transformOrigin: '0 0', transform: `scale(${scale})`, display: 'block' }}
          />
          <div className="float row" style={{ top: 58, left: 12, right: 12, flexWrap: 'wrap', zIndex: 3 }}>
            <select value={route} onChange={(e) => setRoute(e.target.value)} title="Página que se muestra">
              {ROUTES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <button className="btn sm" onClick={() => { setReload(reload + 1) }} title="Recarga la página (así ves la pantalla de carga)">↻ Recargar</button>
            <select value={qual} title="Calidad del dibujo de la mascota en esta vista previa. En «Auto» la web la baja sola si tu equipo va justo, y entonces se ve peor" onChange={(e) => { setQual(e.target.value); try { localStorage.setItem('animlab-q', e.target.value) } catch {} }}>
              <option value="auto">Calidad: auto{qual === 'auto' && qNow ? ` (${qNow})` : ''}</option>
              <option value="4">Calidad: alta</option>
              <option value="3">Calidad: media</option>
              <option value="2">Calidad: baja</option>
              <option value="1">Calidad: mínima</option>
            </select>
            {(() => {
              // «ver en su lugar»: the raw preview plays the clip wherever she stands (e.g. the gate's sign); this goes to the pose / variation that uses it, with its framing and layer
              let at: { sec: Sec; pose: string; i: number } | null = null
              for (const [pose, sl] of Object.entries(slots)) {
                const i = sl.variants.findIndex((v) => v.clip === saveName)
                const { pose: bp, action } = splitKey(pose)
                const itSec = action ? ITEMS.find((x) => x.id === action)?.sec : undefined
                const sec = i >= 0 ? (action ? SECTIONS.find((x) => x.id === itSec) ?? SECTIONS.find((x) => (x.poses as string[]).includes(bp)) : SECTIONS.find((x) => (x.poses as string[]).includes(bp))) : undefined
                if (sec) { at = { sec, pose, i }; break }
              }
              return <button className="btn sm" disabled={!at} onClick={() => { api.current?.preview(false); at && tryPose(at.sec, at.pose, at.i) }} title={at ? `Lo reproduce en su sitio: ${at.sec.label} · ${at.pose} (variación ${at.i + 1}), con su encuadre y capa` : 'Esta animación no está asignada a ninguna pose (asígnala en Lugares)'}>📍 Ver en su lugar</button>
            })()}
            <button className="btn sm" onClick={() => { api.current?.preview(true); for (const [pose, s] of Object.entries(slots)) { const i = s.variants.findIndex((v) => v.clip === saveName); if (i >= 0) { postBc({ framing: framingOf(s.variants[i], splitKey(pose).pose), pose, idx: i }); break } } }} title="Envía a la web real lo que estás editando; se actualiza en directo">▶ Ver la animación que edito</button>
            <button className="btn sm" onClick={() => { api.current?.preview(false); postBc({ release: true }) }} title="Quita la animación y suelta la pose forzada">⏹ Soltar</button>
            <button className="btn sm" onClick={() => { try { const w = (document.querySelector('iframe') as HTMLIFrameElement).contentWindow as Window & { __animLog?: unknown[] }; navigator.clipboard?.writeText(JSON.stringify(w.__animLog ?? [], null, 1)); setWebNote(`Registro copiado (${w.__animLog?.length ?? 0} entradas): dónde y cuándo se reprodujo cada animación.`) } catch {} }} title="Copia el registro de animaciones reproducidas por la web: hora, pose, clip, sitio y sección">📋 Copiar registro</button>
            <button className={`btn sm ${frozen ? 'on' : ''}`} onClick={() => { postBc({ freeze: !frozen }); setFrozen(!frozen) }} title="Congela la web: animaciones, transiciones y reacciones al ratón se paran para que puedas colocar a la mascota sin que nada se mueva">{frozen ? '▶ Reanudar web' : '⏸ Pausar web'}</button>
            <button className="btn sm" onClick={() => postBc({ gag: 'knock' })} title="El gag «¿sigues ahí?» está apagado en la vista previa; actívalo a mano">🚪 Gag «¿sigues ahí?»</button>
            {webNote && <span className="chip" style={{ background: 'var(--acc)', color: '#fff' }}>{webNote}</span>}
            <span className="grow" />
            <button className={`btn sm ${full ? 'on' : ''}`} onClick={() => { setFull(!full); setView('web') }} title="Ver la web a pantalla completa, tapándolo todo (Esc para salir)">{full ? '✕ Cerrar popup' : '⤢ Pantalla completa'}</button>
          </div>
        </div>

        {drag && (
          <div style={{ position: 'absolute', inset: 8, border: '2px dashed var(--acc)', borderRadius: 10, display: 'grid', placeItems: 'center', fontSize: 16, background: '#9b7bff22', zIndex: 80 }}>
            suelta aquí tus tomas (.json de Json2Anim) o animaciones
          </div>
        )}
      </div>

      {/* ---------- sidebar ---------- */}
      <div className="side" style={{ position: 'relative' }}>
        <Grip axis="x" size={sideW} set={setSideW} reset={resetSideW} invert style={{ left: -4 }} />
        <div className="head">
          <div className="title">{info?.name ?? 'Estudio de animación'}</div>
          {info ? (
            <div className="chips">
              <span className="chip">{info.duration.toFixed(2)} s · {info.frames} fotogramas</span>
              {info.editable && warns > 0 && <span className="chip warn" title="Mira «Avanzado › Piernas»">{warns} aviso{warns > 1 ? 's' : ''} en piernas</span>}
            </div>
          ) : (
            <div className="hint">Elige o arrastra una toma para empezar.</div>
          )}
        </div>

        <div className="tabs">
          {([['edit', 'Editar'], ['places', 'Lugares']] as const).map(([k, t]) => (
            <button key={k} className={`tab ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>{t}</button>
          ))}
          <button className={`tab ${ADV.includes(tab) ? 'on' : ''}`} onClick={() => { if (!ADV.includes(tab)) setTab('scan') }}>Avanzado</button>
        </div>
        {ADV.includes(tab) && (
          <div className="subtabs">
            {([['scan', 'Revisar'], ['legs', 'Piernas'], ['phys', 'Física'], ['batch', 'Arreglar todas']] as const).map(([k, t]) => (
              <button key={k} className={`chip ${tab === k ? 'on' : ''}`} style={{ cursor: 'pointer' }} onClick={() => { setTab(k); if (k === 'phys') setView('web') /* the preview sleeps outside the web view: no physics or colliders to see */ }}>{t}</button>
            ))}
          </div>
        )}

        {info?.editable && (tab === 'edit' || tab === 'legs') && (
          <div className="modbar">
            {changedCount ? (
              <>
                <i className="dot" style={{ marginLeft: 0 }} />
                <span className="grow">{changedCount} {changedCount > 1 ? 'secciones con ajustes' : 'sección con ajustes'} respecto al original</span>
                <button className="btn sm" onClick={resetAll}>Volver al original</button>
              </>
            ) : (
              <span className="dim grow">Sin cambios: tal como se abrió. Los ajustes marcados con un punto se han tocado.</span>
            )}
          </div>
        )}

        <div className="scroll">
          {/* ====== ANIMACIONES ====== */}
          {tab === 'batch' && (
            <>
              {msg && <div className="issue ok" style={{ margin: '8px 14px 0' }}>{msg}</div>}
              <Sect title="Arreglar todas a la vez" summary={`${clips.filter((c) => c.stage === 'baked').length} convertidas`} open={isOpen('batch', false)} onToggle={() => toggleSec('batch', false)}>
                <div className="hint" style={{ margin: 0 }}>Analiza las convertidas con y sin el auto-arreglo de piernas, y guarda las arregladas en «Listas».</div>
                <div className="row">
                  <button className="btn grow" disabled={busy} onClick={async () => { setBusy(true); setRows(await api.current!.review(clips.filter((c) => c.stage === 'baked'), false)); setBusy(false) }}>Analizar</button>
                  <button className="btn pri grow" disabled={busy} onClick={async () => { setBusy(true); setRows(await api.current!.review(clips.filter((c) => c.stage === 'baked'), true)); setBusy(false); setMsg('Versiones arregladas guardadas en «Listas»'); refreshList() }}>{busy ? 'Trabajando…' : 'Arreglar y guardar todas'}</button>
                </div>
                {rows && (
                  <div className="list">
                    {rows.map((r) => {
                      const w = (l: Issue[]) => l.filter((i) => i.level === 'warn').length
                      return (
                        <div key={r.name} className="row" style={{ justifyContent: 'space-between' }} title={r.after.map((i) => i.text).join(String.fromCharCode(10))}>
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name}</span>
                          <span style={{ color: w(r.after) ? 'var(--warn)' : 'var(--ok)', whiteSpace: 'nowrap' }}>{w(r.before)} → {w(r.after)} avisos</span>
                        </div>
                      )
                    })}
                  </div>
                )}
              </Sect>
            </>
          )}


          {/* ====== EDITAR: recorte → cuerpo → manos ====== */}
          {tab === 'edit' && (!info?.editable ? nothing : (
            <>
              <Sect
                title="Recorte y bucle"
                summary={`${(((rangeEnd - edit.start) + 1) / FPS).toFixed(2)} s${edit.loop ? ` · bucle cerrado (${edit.loopN})` : ''}`}
                tone={info.seamMax > 8 && !edit.loop ? 'warn' : undefined}
                changed={trimC || edit.loop}
                onReset={resetTrim}
                open={isOpen('trim', true)}
                onToggle={() => toggleSec('trim', true)}
              >
                <div className="hint" style={{ margin: 0 }}>Elige qué trozo de la toma se usa y haz que al repetirse no salte.</div>
                <Field label="Inicio" value={`fotograma ${edit.start}`} changed={edit.start !== 0} def="0" onReset={() => upEdit({ start: 0 })}>
                  <input type="range" min={0} max={Math.max(1, baseFrames - 1)} value={edit.start} onChange={(e) => upEdit({ start: Math.min(+e.target.value, rangeEnd - 1) })} />
                </Field>
                <Field label="Final" value={`fotograma ${rangeEnd}`} changed={rangeEnd !== baseFrames - 1} def={String(baseFrames - 1)} onReset={() => upEdit({ end: baseFrames - 1 })}>
                  <input type="range" min={0} max={Math.max(1, baseFrames - 1)} value={rangeEnd} onChange={(e) => upEdit({ end: Math.max(+e.target.value, edit.start + 1) })} />
                </Field>
                <div className="row">
                  <button
                    className="btn sm pri"
                    title="Busca, cerca del inicio y del final que tienes marcados, el par de fotogramas que mejor encaja para que se repita sin saltos, y los fija"
                    onClick={() => {
                      const f = api.current?.findLoop()
                      if (!f) return
                      const undo = { start: edit.start, end: rangeEnd, loop: edit.loop, loopN: edit.loopN }
                      upEdit({ start: f.start, end: f.end, loop: true, loopN: f.after < 1.5 ? 4 : Math.max(6, Math.min(40, Math.round(6 + f.after))) })
                      setLoopMsg({ text: f.start === undo.start && f.end === undo.end ? `Ya era el mejor par cerca (diferencia ${f.after.toFixed(1)}°).` : `Inicio ${undo.start} → ${f.start}, final ${undo.end} → ${f.end}. Diferencia entre extremos: ${f.before.toFixed(1)}° → ${f.after.toFixed(1)}°.`, undo })
                    }}
                  >
                    🔁 Fijar el bucle perfecto más cercano
                  </button>
                  {loopMsg && <button className="btn sm" onClick={() => { upEdit(loopMsg.undo); setLoopMsg(null) }}>Deshacer</button>}
                </div>
                {loopMsg && <div className="issue ok">{loopMsg.text}</div>}
                {info.seamMax > 8 && !edit.loop && (
                  <div className="issue warn">
                    El final se aparta hasta {info.seamMax.toFixed(0)}° del principio: si se repite, saltará.
                    <div className="row" style={{ marginTop: 6 }}>
                      <button className="btn sm pri" onClick={() => upEdit({ loop: true, loopN: Math.max(9, Math.min(60, Math.round(9 + info.seamMax / 6))) })}>Cerrar bucle ({Math.max(9, Math.min(60, Math.round(9 + info.seamMax / 6)))} fotogramas)</button>
                    </div>
                  </div>
                )}
                <Field label="Cerrar bucle" changed={edit.loop} def="desactivado" onReset={() => upEdit({ loop: false, loopN: 10 })} hint="Mezcla el final con el principio para que no se note el salto. Cuanto más distinto sea el final, más fotogramas necesita.">
                  <label className="row"><input type="checkbox" checked={edit.loop} onChange={(e) => upEdit({ loop: e.target.checked })} /> activado</label>
                </Field>
                {edit.loop && (
                  <Field label="Fotogramas de mezcla" value={String(edit.loopN)} changed={edit.loopN !== 10} def="10" onReset={() => upEdit({ loopN: 10 })}>
                    <input type="range" min={2} max={90} value={edit.loopN} onChange={(e) => upEdit({ loopN: +e.target.value })} />
                  </Field>
                )}
              </Sect>

              <Sect
                title="Velocidad"
                summary={(edit.speed ?? 1) !== 1 || edit.speedCurve?.length ? `${(edit.speed ?? 1).toFixed(2)}×${edit.speedCurve?.length ? ' · con curva' : ''} · ${(info ? (info.frames - 1) / FPS : 0).toFixed(2)} s` : 'como se grabó'}
                changed={(edit.speed ?? 1) !== 1 || !!edit.speedCurve?.length}
                onReset={() => upEdit({ speed: 1, speedCurve: undefined })}
                open={isOpen('speed', false)}
                onToggle={() => toggleSec('speed', false)}
              >
                <Field label="Velocidad general" value={`${(edit.speed ?? 1).toFixed(2)}×`} changed={(edit.speed ?? 1) !== 1} def="1×" onReset={() => upEdit({ speed: 1 })} hint="Multiplica toda la animación: 0,5× = a cámara lenta, 2× = el doble de rápido. La duración del clip cambia.">
                  <input type="range" min={0.25} max={3} step={0.05} value={edit.speed ?? 1} onChange={(e) => upEdit({ speed: +e.target.value })} />
                </Field>
                <Field label="Curva de velocidad" hint="Eje X = momento del clip, eje Y = velocidad en ese momento. Clic en un hueco = punto nuevo, arrastrar = mover, doble clic en un punto = borrarlo. Sin puntos = velocidad constante.">
                  <SpeedCurve keys={edit.speedCurve ?? []} speed={edit.speed ?? 1} onChange={(k, live) => upEdit({ speedCurve: k.length ? k : undefined }, live)} />
                </Field>
                <div className="row" style={{ flexWrap: 'wrap' }}>
                  {SPEED_PRESETS.map(([l, k]) => <button key={l} className="btn sm" onClick={() => upEdit({ speedCurve: k.length ? k : undefined })}>{l}</button>)}
                </div>
                <div className="hint" style={{ margin: 0 }}>La velocidad se aplica antes que el resto de ajustes. Si ya tienes claves de huesos, sus fotogramas se refieren al clip ya reajustado: pon la velocidad primero.</div>
              </Sect>

              <Sect
                title="Claves por hueso"
                summary={kfCount ? `${kfCount} hueso${kfCount > 1 ? 's' : ''} con claves` : 'sin claves'}
                changed={kfCount > 0}
                onReset={() => { upEdit({ keys: undefined }); setSelKey(null) }}
                open={isOpen('keys', false)}
                onToggle={() => toggleSec('keys', false)}
              >
                <div className="hint" style={{ margin: 0 }}>Corrige a mano un momento concreto (manos, brazos, cabeza, pies…). Elige un hueso en la línea de tiempo del visor, ponte en un fotograma y arrastra el gizmo: se crea una clave. Entre claves el giro es suave y fuera de ellas se mantiene. Atajos: K = clave nueva, Supr = borrar la seleccionada.</div>
                {kfCount > 0 ? (
                  <div className="chips">
                    {keyedBones(edit.keys).map((b) => (
                      <button key={b} className="chip" style={{ cursor: 'pointer' }} title="Elegir este hueso en la línea de tiempo" onClick={() => setKfBone(b)}>{boneLabel(b)} · {edit.keys![b].k.length}</button>
                    ))}
                  </div>
                ) : <div className="hint" style={{ margin: 0 }}>Aún no hay claves en esta animación.</div>}
              </Sect>

              <details className="more">
                <summary>Más ajustes <span className="dim">· cuerpo, orientación de huesos, manos y poses</span></summary>
              <Sect
                title="Cuerpo"
                summary={`${edit.smooth ? `suavizado ${edit.smooth}` : 'sin suavizar'} · cadera ${{ lock: 'fija', detrend: 'sin deriva', keep: 'tal cual' }[edit.hips]}`}
                changed={edit.smooth !== 0 || edit.hips !== 'lock'}
                onReset={() => upEdit({ smooth: 0, hips: 'lock' })}
                open={isOpen('body', true)}
                onToggle={() => toggleSec('body', true)}
              >
                <Field label="Suavizar" value={edit.smooth === 0 ? 'no' : String(edit.smooth)} changed={edit.smooth !== 0} def="no" onReset={() => upEdit({ smooth: 0 })} hint="Quita temblores de la captura. Demasiado y pierde viveza.">
                  <input type="range" min={0} max={8} value={edit.smooth} onChange={(e) => upEdit({ smooth: +e.target.value })} />
                </Field>
                <Field label="Cadera: posición en X/Z" changed={edit.hips !== 'lock'} def="fija" onReset={() => upEdit({ hips: 'lock' })} hint="«fija» deja a la mascota en su sitio aunque la captura se desplace.">
                  <select value={edit.hips} onChange={(e) => upEdit({ hips: e.target.value as Edit['hips'] })}>
                    <option value="lock">fija</option>
                    <option value="detrend">quitar deriva</option>
                    <option value="keep">tal cual</option>
                  </select>
                </Field>
                <Field label="Cadera recta" value={`${Math.round((edit.hipsLevel ?? 0) * 100)}%`} changed={(edit.hipsLevel ?? 0) > 0} def="0%" onReset={() => upEdit({ hipsLevel: 0 })} hint="Quita la inclinación de la cadera (adelante-atrás y de lado) y deja solo el giro. El torso conserva su postura. 100% = cadera siempre recta.">
                  <input type="range" min={0} max={100} value={Math.round((edit.hipsLevel ?? 0) * 100)} onChange={(e) => upEdit({ hipsLevel: +e.target.value / 100 })} />
                </Field>
                <Field label="Columna recta" value={`${Math.round((edit.spineLevel ?? 0) * 100)}%`} changed={(edit.spineLevel ?? 0) > 0} def="0%" onReset={() => upEdit({ spineLevel: 0 })} hint="Quita la curvatura de la columna (torso y pecho, adelante-atrás y de lado) y deja solo el giro. La cabeza y los brazos conservan su postura. 100% = columna siempre recta.">
                  <input type="range" min={0} max={100} value={Math.round((edit.spineLevel ?? 0) * 100)} onChange={(e) => upEdit({ spineLevel: +e.target.value / 100 })} />
                </Field>
              </Sect>

              <Sect
                title="Orientación de huesos"
                summary={Object.keys(edit.bones).length ? `${Object.keys(edit.bones).length} ajustado${Object.keys(edit.bones).length > 1 ? 's' : ''}` : 'sin ajustes'}
                changed={Object.keys(edit.bones).length > 0}
                onReset={() => upEdit({ bones: {} })}
                open={isOpen('bones', false)}
                onToggle={() => toggleSec('bones', false)}
              >
                <div className="hint" style={{ margin: 0 }}>Corrige un hueso que quede mal orientado: giro fijo sobre ejes del mundo, durante toda la animación. Se ve al momento en el visor y en la web.</div>
                <select value={boneSel} onChange={(e) => setBoneSel(e.target.value)}>
                  {BONE_LIST.filter((b) => baseBones.includes(b)).map((b) => <option key={b} value={b}>{boneLabel(b)}{edit.bones[b] ? ' ●' : ''}</option>)}
                </select>
                {(() => {
                  const b = edit.bones[boneSel] ?? { x: 0, y: 0, z: 0, follow: false, mirror: false }
                  return (
                    <>
                      <Field label="Inclinar adelante ↔ atrás" value={`${b.x}°`} changed={b.x !== 0} def="0°" onReset={() => setBone(boneSel, { x: 0 })}>
                        <input type="range" min={-60} max={60} step={1} value={b.x} onChange={(e) => setBone(boneSel, { x: +e.target.value })} />
                      </Field>
                      <Field label="Girar a un lado ↔ otro" value={`${b.y}°`} changed={b.y !== 0} def="0°" onReset={() => setBone(boneSel, { y: 0 })}>
                        <input type="range" min={-60} max={60} step={1} value={b.y} onChange={(e) => setBone(boneSel, { y: +e.target.value })} />
                      </Field>
                      <Field label="Inclinar de lado" value={`${b.z}°`} changed={b.z !== 0} def="0°" onReset={() => setBone(boneSel, { z: 0 })}>
                        <input type="range" min={-60} max={60} step={1} value={b.z} onChange={(e) => setBone(boneSel, { z: +e.target.value })} />
                      </Field>
                      <Adv>
                        <label className="row"><input type="checkbox" checked={b.follow} onChange={(e) => setBone(boneSel, { follow: e.target.checked })} /> arrastrar también los huesos de debajo <span className="dim">(si no, solo gira este hueso y los demás se quedan como estaban)</span></label>
                        {mirrorName(boneSel) && <label className="row"><input type="checkbox" checked={b.mirror} onChange={(e) => setBone(boneSel, { mirror: e.target.checked })} /> aplicar espejado al lado opuesto</label>}
                      </Adv>
                      <div className="row">
                        <button className="btn sm" disabled={isZero(b)} onClick={() => setBone(boneSel, { x: 0, y: 0, z: 0 })}>Quitar este ajuste</button>
                      </div>
                    </>
                  )
                })()}
                {Object.keys(edit.bones).length > 0 && (
                  <div className="chips">
                    {Object.entries(edit.bones).map(([n, b]) => (
                      <button key={n} className="chip" style={{ cursor: 'pointer' }} title="Elegir" onClick={() => setBoneSel(n)}>{boneLabel(n)} {b.x}/{b.y}/{b.z}</button>
                    ))}
                  </div>
                )}
              </Sect>

              <Sect
                title="Manos y dedos"
                summary={`${Math.round(params.fingers * 100)}% · ${edit.fingerFix.on ? 'dedos corregidos' : 'sin corregir'}`}
                changed={params.fingers !== 1 || edit.fingerFix.on}
                onReset={() => { set({ fingers: 1 }); upEdit({ fingerFix: { ...DEFAULT_EDIT.fingerFix } }) }}
                open={isOpen('hands', false)}
                onToggle={() => toggleSec('hands', false)}
              >
                <Field label="Intensidad" value={`${Math.round(params.fingers * 100)}%`} changed={params.fingers !== 1} def="100%" onReset={() => set({ fingers: 1 })} hint="0% = manos relajadas, 100% = como se grabó.">
                  <input type="range" min={0} max={1.5} step={0.05} value={params.fingers} onChange={(e) => set({ fingers: +e.target.value })} />
                </Field>
                <Field label="Corregir dedos rotos" changed={edit.fingerFix.on} def="desactivado" onReset={() => upEdit({ fingerFix: { ...DEFAULT_EDIT.fingerFix } })} hint="Un dedo solo se dobla hacia la palma (y un poco hacia atrás). Lo que la captura haya abierto de lado o torcido se recorta a estos límites. No afecta a los pulgares.">
                  <label className="row"><input type="checkbox" checked={edit.fingerFix.on} onChange={(e) => upEdit({ fingerFix: { ...edit.fingerFix, on: e.target.checked } })} /> activado</label>
                </Field>
                {edit.fingerFix.on && (
                  <Adv>
                    <Field label="Cierre máx. por articulación" value={`${edit.fingerFix.curl ?? 55}°`} hint="Evita puños: la captura de dedos suele exagerar el doblado. 55° = mano relajada, 90° = puño.">
                      <input type="range" min={10} max={100} value={edit.fingerFix.curl ?? 55} onChange={(e) => upEdit({ fingerFix: { ...edit.fingerFix, curl: +e.target.value } })} />
                    </Field>
                    <Field label="Apertura lateral máx." value={`${edit.fingerFix.spread}°`}>
                      <input type="range" min={0} max={40} value={edit.fingerFix.spread} onChange={(e) => upEdit({ fingerFix: { ...edit.fingerFix, spread: +e.target.value } })} />
                    </Field>
                    <Field label="Torsión máx." value={`${edit.fingerFix.twist}°`}>
                      <input type="range" min={0} max={40} value={edit.fingerFix.twist} onChange={(e) => upEdit({ fingerFix: { ...edit.fingerFix, twist: +e.target.value } })} />
                    </Field>
                    <Field label="Hacia atrás máx." value={`${edit.fingerFix.back}°`}>
                      <input type="range" min={0} max={40} value={edit.fingerFix.back} onChange={(e) => upEdit({ fingerFix: { ...edit.fingerFix, back: +e.target.value } })} />
                    </Field>
                  </Adv>
                )}
                <div className="sep" />
                <div className="hint" style={{ margin: 0 }}>Para todas las animaciones ya guardadas (las que usa la web), no solo esta:</div>
                <div className="row">
                  <button className="btn sm" title="Sustituye los dedos de todas las animaciones ya guardadas (las que usa la web) por una mano relajada" onClick={fixAllFingers}>🛠 Manos relajadas en todas las guardadas</button>
                </div>
                {fixMsg && <div className="issue ok">{fixMsg}</div>}
              </Sect>

              <Sect
                title="Retoque de pose"
                summary={clipPose ? `copiada: fotograma ${clipPose.f}` : `${userPoses.length} guardada${userPoses.length === 1 ? '' : 's'}`}
                open={isOpen('pose', false)}
                onToggle={() => toggleSec('pose', false)}
              >
                <div className="hint" style={{ margin: 0 }}>Retocar una pose rápido, sobre el fotograma en el que estés. En el visor elige <b>Mover</b> (G; mano o pie según el hueso elegido) o <b>Mirada</b> y arrastra la flecha: el brazo, la pierna o el cuello se resuelven solos y se escriben como claves. <b>R</b> vuelve a rotar hueso a hueso. Con «solo esta zona» el retoque se desvanece a ambos lados en vez de arrastrarse al resto del clip.</div>
                <Field label="Huesos a los que afecta" hint="Copiar, pegar, espejar, mantener y guardar usan este grupo.">
                  <select value={pGroup} onChange={(e) => setPGroup(e.target.value as Group)}>
                    {GROUPS.map(([g, l]) => <option key={g} value={g}>{l}</option>)}
                  </select>
                </Field>
                <Field label="Fundido de la zona" value={zone.on ? `±${zone.n} fotogramas` : 'sin acotar'} hint="Fotogramas hasta que la clave nueva vuelve a 0 por cada lado. Valor por defecto: 8 (≈ 0,27 s).">
                  <label className="row"><input type="checkbox" checked={zone.on} onChange={(e) => setZone({ ...zone, on: e.target.checked })} /> solo esta zona</label>
                  <input type="range" min={2} max={30} step={1} value={zone.n} disabled={!zone.on} onChange={(e) => setZone({ ...zone, n: +e.target.value })} />
                </Field>
                <div className="row" style={{ flexWrap: 'wrap' }}>
                  <button className="btn sm" disabled={selKey === null || !keyedBones(edit.keys).includes(kfActive)} title="Añade claves a 0 a ambos lados de la clave seleccionada en la línea de tiempo" onClick={() => zoneNow(false)}>Acotar la clave elegida</button>
                  <button className="btn sm" disabled={!canKey || !keysHere(frameNo).length} title="Añade claves a 0 a ambos lados de todas las claves de este fotograma" onClick={() => zoneNow(true)}>Acotar claves de este fotograma</button>
                </div>
                <div className="sep" />
                <div className="row" style={{ flexWrap: 'wrap' }}>
                  <button className="btn sm" disabled={!canKey} title="Copia la pose de este fotograma (con tus claves)" onClick={copyPose}>Copiar pose</button>
                  <button className="btn sm pri" disabled={!canKey || !clipPose} title="Pega la pose copiada en el fotograma actual" onClick={() => clipPose && applyPose(clipPose.pose, pGroup, 'Pose pegada')}>Pegar pose</button>
                  <button className="btn sm" disabled={!canKey || !clipPose} title="Pega la pose copiada con los lados cambiados (izquierda ↔ derecha)" onClick={() => clipPose && applyPose(Object.fromEntries(Object.entries(clipPose.pose).map(([b, q]) => [mirrorName(b) ?? b, PoseLib.mirrorQ(q)])), pGroup, 'Pose pegada espejada')}>Pegar espejada</button>
                </div>
                <div className="row" style={{ flexWrap: 'wrap' }}>
                  <button className="btn sm" disabled={!canKey} title="Copia el lado izquierdo del personaje al derecho, espejado, en este fotograma" onClick={() => mirrorNow('Left')}>Espejar izq. → der.</button>
                  <button className="btn sm" disabled={!canKey} title="Copia el lado derecho del personaje al izquierdo, espejado, en este fotograma" onClick={() => mirrorNow('Right')}>Espejar der. → izq.</button>
                </div>
                <div className="sep" />
                <div className="lab" style={{ fontWeight: 600 }}>Mantener la pose entre dos fotogramas</div>
                <div className="hint" style={{ margin: 0 }}>Fija el grupo a la pose del fotograma A hasta el B (crea una clave por fotograma, porque el clip sigue moviéndose por debajo). «Con el cuerpo» mantiene la pose respecto al hueso padre; «Fija en el mundo», en el espacio.</div>
                <div className="row" style={{ flexWrap: 'wrap' }}>
                  <label className="row" style={{ gap: 4 }}>A <input type="number" min={0} max={kfFrames - 1} value={hold.a} style={{ width: 62 }} onChange={(e) => setHold({ ...hold, a: +e.target.value })} /></label>
                  <button className="btn sm" disabled={!canKey} onClick={() => setHold({ ...hold, a: nowF(), b: Math.max(hold.b, nowF()) })}>A = actual</button>
                  <label className="row" style={{ gap: 4 }}>B <input type="number" min={0} max={kfFrames - 1} value={hold.b} style={{ width: 62 }} onChange={(e) => setHold({ ...hold, b: +e.target.value })} /></label>
                  <button className="btn sm" disabled={!canKey} onClick={() => setHold({ ...hold, b: nowF(), a: Math.min(hold.a, nowF()) })}>B = actual</button>
                </div>
                <div className="row" style={{ flexWrap: 'wrap' }}>
                  <label className="row" style={{ gap: 4 }}>Entrada <input type="number" min={0} max={60} value={hold.fi} style={{ width: 52 }} onChange={(e) => setHold({ ...hold, fi: Math.max(0, +e.target.value) })} /> f</label>
                  <label className="row" style={{ gap: 4 }}>Salida <input type="number" min={0} max={60} value={hold.fo} style={{ width: 52 }} onChange={(e) => setHold({ ...hold, fo: Math.max(0, +e.target.value) })} /> f</label>
                  <select value={hold.space} onChange={(e) => setHold({ ...hold, space: e.target.value as 'local' | 'world' })}>
                    <option value="local">Con el cuerpo</option>
                    <option value="world">Fija en el mundo</option>
                  </select>
                  <button className="btn sm pri" disabled={!canKey || hold.b < hold.a} onClick={doHold}>Mantener A–B</button>
                </div>
                <div className="sep" />
                <div className="lab" style={{ fontWeight: 600 }}>Poses guardadas <span className="dim" style={{ fontWeight: 400 }}>(solo en este navegador, no van en el clip)</span></div>
                <div className="row">
                  <input type="text" className="grow" placeholder="nombre de la pose" value={poseName} onChange={(e) => setPoseName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && savePose()} />
                  <button className="btn sm" disabled={!canKey} title="Guarda la pose de este fotograma (el grupo elegido arriba)" onClick={savePose}>Guardar esta pose</button>
                </div>
                <div className="list">
                  {seeds.map((p) => (
                    <div key={p.id} className="row" style={{ justifyContent: 'space-between' }}>
                      <span title="Pose de serie, generada con el esqueleto de la mascota">{p.name} <span className="dim">· base</span></span>
                      <button className="btn sm" disabled={!canKey} onClick={() => applyPose(p.pose, pGroup, `«${p.name}»`)}>Aplicar aquí</button>
                    </div>
                  ))}
                  {userPoses.map((p) => (
                    <div key={p.id} className="row" style={{ justifyContent: 'space-between' }}>
                      <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }} title={`${Object.keys(p.pose).length} huesos`}>{p.name}</span>
                      <span className="row">
                        <button className="btn sm" disabled={!canKey} onClick={() => applyPose(p.pose, pGroup, `«${p.name}»`)}>Aplicar aquí</button>
                        <button className="btn sm" title="Borrar esta pose guardada" onClick={() => { const l = userPoses.filter((x) => x.id !== p.id); setUserPoses(l); storePoses(l) }}>✕</button>
                      </span>
                    </div>
                  ))}
                </div>
                {poseMsg && <div className="issue ok">{poseMsg}</div>}
              </Sect>
              </details>            </>
          ))}

          {/* ====== REVISAR: escáner de problemas ====== */}
          {tab === 'scan' && (!info?.editable ? nothing : (
            <>
              <div className="sec">
                <div className="row">
                  <button className="btn pri grow" onClick={doScan} title="Busca tirones, brazos atravesando el cuerpo, límites de articulación, cabeza, pies, bucle y ritmo en lo que ves ahora">🔍 Escanear</button>
                  <button className="btn grow" disabled={!safeIncs.length} onClick={() => addFixes(safeIncs.map(newFix).filter((x): x is Fix => !!x))} title="Aplica solo los arreglos que no cambian el recorte ni los pies: tirones, límites y atravesados">✓ Corregir todo lo seguro{safeIncs.length ? ` (${safeIncs.length})` : ''}</button>
                </div>
                {scan ? (
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <span className="cnt" title="Incidencias sin los arreglos → con los arreglos aplicados">{scan.before.count} incidencias → <b style={{ color: scan.after.count ? 'var(--warn)' : 'var(--ok)' }}>{scan.after.count}</b></span>
                    {cmp.mode === 'off' ? (
                      <>
                        <button className={`btn sm ${params.before ? 'on' : ''}`} disabled={!edit.fixes?.length} title="Alterna el visor entre el clip con y sin los arreglos del escáner" onClick={() => { set({ before: !params.before }); api.current?.rebuild() }}>{params.before ? 'Viendo: antes' : 'Viendo: después'} ⇄</button>
                        <button className="btn sm" disabled={!edit.fixes?.length} title="Muestra a la vez, en el visor, el clip sin los arreglos (fantasma) y con ellos" onClick={() => { setView('anim'); setFull(false); setCmp({ mode: 'ghost', what: 'fixes' }) }}>👻 a la vez</button>
                      </>
                    ) : (
                      <button className={`btn sm ${cmp.what === 'fixes' ? 'on' : ''}`} disabled={!edit.fixes?.length} title="El comparador está activo: muestra a la vez sin y con los arreglos del escáner" onClick={() => setCmp({ what: 'fixes' })}>Antes y después a la vez</button>
                    )}
                  </div>
                ) : (
                  <div className="hint" style={{ margin: 0 }}>Revisa lo que ves ahora (con tus ajustes) y lista lo que suele salir mal: pies y suelo, brazos y manos, cabeza y mirada, tirones y bucle. Cada incidencia se puede ver en la línea de tiempo y, si hay arreglo automático, corregir con un clic; los arreglos se pueden deshacer.</div>
                )}
              </div>

              {(edit.fixes?.length ?? 0) > 0 && (
                <Sect title="Arreglos aplicados" summary={`${edit.fixes!.length}`} changed onReset={() => { upEdit({ fixes: undefined }); set({ before: false }) }} open={isOpen('fixes', true)} onToggle={() => toggleSec('fixes', true)}>
                  <div className="list">
                    {edit.fixes!.map((x) => (
                      <div key={x.id} className="row" style={{ justifyContent: 'space-between', padding: '2px 0' }}>
                        <span style={{ minWidth: 0 }}>
                          {x.label}
                          {x.n !== 0 && x.n !== info.frames && <span className="dim"> · en pausa (cambió la duración)</span>}
                          {x.n !== 0 && <span className="dim"> · {x.f0 === x.f1 ? `fot. ${x.f0}` : `fot. ${x.f0}–${x.f1}`}</span>}
                        </span>
                        <button className="btn sm" onClick={() => undoFix(x.id)}>Deshacer</button>
                      </div>
                    ))}
                  </div>
                  <div className="hint" style={{ margin: 0 }}>El autoguardado los hornea en la animación; «Deshacer» los quita mientras tengas el clip abierto (el original en baked/ nunca se toca).</div>
                </Sect>
              )}

              {scan && (
                <div className="sec">
                  {scan.after.issues.length === 0 && <div className="issue ok">✓ Nada que señalar en este clip.</div>}
                  {(['pies', 'brazos', 'cabeza', 'tiempo'] as Cat[]).map((c) => {
                    const l = scan.after.issues.filter((i) => i.cat === c)
                    if (!l.length) return null
                    return (
                      <div key={c} className="grp">
                        <div className="gt"><b>{CAT_ES[c]}</b> <span className="dim">{l.filter((i) => i.sev !== 'info').length || ''}</span></div>
                        {l.map((i) => (
                          <div key={i.id} className={`inc ${i.sev}`}>
                            <span className="sv" title={`Gravedad: ${i.sev}`}>{i.sev === 'alta' ? '▲' : i.sev === 'media' ? '●' : i.sev === 'baja' ? '○' : 'ℹ'}</span>
                            <span>{i.text}</span>
                            <span className="ac">
                              <button className="btn sm" title="Salta a ese fotograma y elige el hueso para el gizmo" onClick={() => viewInc(i)}>Ver</button>
                              {i.fix && <button className={`btn sm ${i.fix.safe ? 'pri' : ''}`} title={i.fix.safe ? i.fix.label : `${i.fix.label} (cambia el recorte o los pies)`} onClick={() => { const f = newFix(i); if (f) addFixes([f]) }}>Corregir</button>}
                            </span>
                            <span className="rg">{i.kind === 'gaze' ? 'toda la animación' : i.f0 === i.f1 ? `fot. ${i.f0}` : `fot. ${i.f0}–${i.f1}`}{i.bones.length ? ` · ${boneEs(i.bones[0])}${i.bones.length > 1 ? ` +${i.bones.length - 1}` : ''}` : ''}{i.fix ? ` · ${i.fix.label}` : ''}</span>
                          </div>
                        ))}
                      </div>
                    )
                  })}
                  <div className="hint" style={{ margin: 0 }}>{scan.after.badFrames} de {scan.after.frames} fotogramas señalados. Las bandas de colores de la línea de tiempo marcan dónde.</div>
                </div>
              )}
            </>
          ))}

          {/* ====== PIERNAS ====== */}
          {tab === 'legs' && (!info?.editable || !diag ? nothing : (
            <>
              <div className="sec">
                <div className="row">
                  <button className="btn pri grow" onClick={() => upEdit({ legs: { ...AUTO_LEGS } })} title="Rodillas de bisagra, giro limitado, suavizado y pies fijos al suelo">✨ Auto-arreglar piernas</button>
                  <button className="btn" disabled={!legsAny} onClick={resetLegs} title="Vuelve las piernas, la altura y el suelo al original">↺ Original</button>
                </div>
                <div className="hint" style={{ margin: 0 }}>Empieza por Auto-arreglar y retoca a mano lo que siga mal mirando el diagnóstico.</div>
              </div>

              <Sect title="Diagnóstico" summary={warns ? `${warns} aviso${warns > 1 ? 's' : ''}` : 'todo bien'} tone={warns ? 'warn' : 'ok'} open={isOpen('diag', true)} onToggle={() => toggleSec('diag', true)}>
                <div className="list">
                  {diag.issues.map((i, k) => (
                    <div key={k} className={`issue ${i.level}`}>{i.level === 'warn' ? '⚠ ' : i.level === 'ok' ? '✓ ' : 'ℹ '}{i.text}</div>
                  ))}
                </div>
                {diag.series && (
                  <>
                    <Chart title="Altura de tobillos (m) · línea = suelo" a={diag.series.ankleY[0]} b={diag.series.ankleY[1]} lo={0.05} hi={0.6} line={0.116} t={dur ? time / dur : 0} />
                    <Chart title="Flexión de rodilla (°)" a={diag.series.flex[0]} b={diag.series.flex[1]} lo={-20} hi={150} line={0} t={dur ? time / dur : 0} />
                    <Chart title="Giro brusco de cadera y piernas por fotograma (°) · los picos son saltos" a={diag.series.jerk} b={diag.series.jerk} lo={0} hi={10} line={3} t={dur ? time / dur : 0} />
                    <Chart title="Rodilla torcida fuera de su bisagra (°) · línea = límite" a={diag.series.off[0]} b={diag.series.off[1]} lo={0} hi={40} line={10} t={dur ? time / dur : 0} />
                  </>
                )}
              </Sect>

              <Sect
                title="Rodillas y suavizado"
                summary={legsCorr ? `rodilla ${Math.round(edit.legs.knee * 100)}% · suavizado ${edit.legs.smooth || 'no'}${edit.legs.calm ? ` · calma ${Math.round(edit.legs.calm * 100)}%` : ''}` : 'sin correcciones'}
                changed={legsCorr}
                onReset={() => upEdit({ legs: { ...edit.legs, knee: 0, twistMax: 0, smooth: 0, calm: 0 } })}
                open={isOpen('legcorr', true)}
                onToggle={() => toggleSec('legcorr', true)}
              >
                <Field label="Rodillas: solo bisagra" value={`${Math.round(edit.legs.knee * 100)}%`} changed={edit.legs.knee !== 0} def="0%" onReset={() => upEdit({ legs: { ...edit.legs, knee: 0 } })} hint="Evita que las rodillas se rompan o giren hacia los lados.">
                  <input type="range" min={0} max={1} step={0.05} value={edit.legs.knee} onChange={(e) => upEdit({ legs: { ...edit.legs, knee: +e.target.value } })} />
                </Field>
                <Field label="Suavizar cadera y piernas" value={edit.legs.smooth ? String(edit.legs.smooth) : 'no'} changed={edit.legs.smooth !== 0} def="no" onReset={() => upEdit({ legs: { ...edit.legs, smooth: 0 } })} hint="Quita saltitos y temblores solo de la cadera y las piernas; los brazos no se tocan.">
                  <input type="range" min={0} max={6} value={edit.legs.smooth} onChange={(e) => upEdit({ legs: { ...edit.legs, smooth: +e.target.value } })} />
                </Field>
                <Field label="Calmar piernas" value={`${Math.round((edit.legs.calm ?? 0) * 100)}%`} changed={(edit.legs.calm ?? 0) !== 0} def="0%" onReset={() => upEdit({ legs: { ...edit.legs, calm: 0 } })} hint="Reduce el movimiento de las piernas acercándolas a su pose media. Útil cuando se agitan demasiado o el cuerpo no parece apoyado.">
                  <input type="range" min={0} max={1} step={0.05} value={edit.legs.calm ?? 0} onChange={(e) => upEdit({ legs: { ...edit.legs, calm: +e.target.value } })} />
                </Field>
                <Adv>
                  <Field label="Límite de giro del muslo" value={edit.legs.twistMax ? edit.legs.twistMax + '°' : 'no'} changed={edit.legs.twistMax !== 0} def="no" onReset={() => upEdit({ legs: { ...edit.legs, twistMax: 0 } })}>
                    <input type="range" min={0} max={90} step={5} value={edit.legs.twistMax} onChange={(e) => upEdit({ legs: { ...edit.legs, twistMax: +e.target.value } })} />
                  </Field>
                </Adv>
              </Sect>

              <Sect
                title="Pies y suelo"
                summary={edit.legs.plant ? `pies fijos${edit.legs.floorOn ? ` · suelo falso ${((edit.legs.floor ?? 0) * 100).toFixed(1)} cm` : ''}` : 'pies libres'}
                changed={legsFeet}
                onReset={() => upEdit({ legs: { ...edit.legs, plant: false, plantTol: DEFAULT_LEGS.plantTol, floorOn: false, flat: undefined, floor: undefined } })}
                open={isOpen('feet', true)}
                onToggle={() => toggleSec('feet', true)}
              >
                <Field label="Fijar pies al suelo" changed={edit.legs.plant} def="desactivado" onReset={() => upEdit({ legs: { ...edit.legs, plant: false } })} hint="Cuando un pie se apoya, se queda quieto en vez de resbalar.">
                  <label className="row"><input type="checkbox" checked={edit.legs.plant} onChange={(e) => upEdit({ legs: { ...edit.legs, plant: e.target.checked } })} /> activado</label>
                </Field>
                <Field label="Pegar pies al suelo (baja la cadera)" value={`${Math.round((edit.legs.glue ?? 0) * 100)}%`} changed={(edit.legs.glue ?? 0) > 0} def="0%" onReset={() => upEdit({ legs: { ...edit.legs, glue: 0 } })} hint="Si los dos pies se levantan a la vez (de puntillas, un bote de la captura), la cadera baja lo mismo para que sigan apoyados en el suelo. 100% = siempre pegados.">
                  <input type="range" min={0} max={100} value={Math.round((edit.legs.glue ?? 0) * 100)} onChange={(e) => upEdit({ legs: { ...edit.legs, glue: +e.target.value / 100 } })} />
                </Field>
                {edit.legs.plant && (
                  <>
                    <Field label="Suelo falso" changed={!!edit.legs.floorOn} def="desactivado" onReset={() => upEdit({ legs: { ...edit.legs, floorOn: false } })} hint="Para tomas sentadas o sobre algo (el cartel): los pies se apoyan en un suelo a esa altura, aunque no sea el del avatar, y el IK los fija ahí.">
                      <label className="row"><input type="checkbox" checked={!!edit.legs.floorOn} onChange={(e) => upEdit({ legs: { ...edit.legs, floorOn: e.target.checked } })} /> activado</label>
                    </Field>
                    {edit.legs.floorOn && (
                      <Field label="Altura del suelo falso" value={`${((edit.legs.floor ?? 0) * 100).toFixed(1)} cm`} changed={(edit.legs.floor ?? 0) !== 0} def="0 cm" onReset={() => upEdit({ legs: { ...edit.legs, floor: 0 } })}>
                        <input type="range" min={0} max={0.8} step={0.005} value={edit.legs.floor ?? 0} onChange={(e) => upEdit({ legs: { ...edit.legs, floor: +e.target.value } })} />
                        <button className="btn sm" onClick={() => { const f = api.current?.suggestFloor(); if (f !== null && f !== undefined) upEdit({ legs: { ...edit.legs, floorOn: true, floor: f } }) }}>📐 Calcular desde la animación</button>
                      </Field>
                    )}
                    <Field label="Adaptar pies al suelo" value={`${Math.round((edit.legs.flat ?? (edit.legs.floorOn ? 1 : 0)) * 100)}%`} changed={edit.legs.flat !== undefined} def={edit.legs.floorOn ? '100%' : '0%'} onReset={() => upEdit({ legs: { ...edit.legs, flat: undefined } })} hint="Mientras un pie está apoyado, la planta se pone plana sobre el suelo (solo conserva hacia dónde mira).">
                      <input type="range" min={0} max={1} step={0.05} value={edit.legs.flat ?? (edit.legs.floorOn ? 1 : 0)} onChange={(e) => upEdit({ legs: { ...edit.legs, flat: +e.target.value } })} />
                    </Field>
                    <Adv>
                      <Field label="Tolerancia de suelo" value={`${(edit.legs.plantTol * 100).toFixed(1)} cm`} changed={edit.legs.plantTol !== DEFAULT_LEGS.plantTol} def="3.5 cm" onReset={() => upEdit({ legs: { ...edit.legs, plantTol: DEFAULT_LEGS.plantTol } })}>
                        <input type="range" min={0.01} max={0.08} step={0.005} value={edit.legs.plantTol} onChange={(e) => upEdit({ legs: { ...edit.legs, plantTol: +e.target.value } })} />
                      </Field>
                    </Adv>
                  </>
                )}
              </Sect>

              <Sect
                title="Altura de la cadera"
                summary={`${{ auto: 'auto', mean: 'en la media', abs: 'absoluta' }[edit.hipsY]} · pies al suelo ${{ auto: 'auto', on: 'siempre', off: 'no' }[edit.ground]}`}
                changed={edit.hipsY !== 'auto' || edit.ground !== 'auto'}
                onReset={() => upEdit({ hipsY: 'auto', ground: 'auto' })}
                open={isOpen('hipy', false)}
                onToggle={() => toggleSec('hipy', false)}
              >
                <Field label="Altura de la cadera" changed={edit.hipsY !== 'auto'} def="auto" onReset={() => upEdit({ hipsY: 'auto' })} hint="«auto» respeta las tomas sentadas o colgadas.">
                  <select value={edit.hipsY} onChange={(e) => upEdit({ hipsY: e.target.value as Edit['hipsY'] })}>
                    <option value="auto">auto</option>
                    <option value="mean">centrada en la media</option>
                    <option value="abs">absoluta</option>
                  </select>
                </Field>
                <Field label="Bajar los pies al suelo" changed={edit.ground !== 'auto'} def="auto" onReset={() => upEdit({ ground: 'auto' })}>
                  <select value={edit.ground} onChange={(e) => upEdit({ ground: e.target.value as Edit['ground'] })}>
                    <option value="auto">auto</option>
                    <option value="on">siempre</option>
                    <option value="off">no</option>
                  </select>
                </Field>
              </Sect>
            </>
          ))}

          <NowPlaying />
          {/* ====== LUGARES ====== (árbol por sección de la web: ver Lugares.tsx y catalog.ts) */}
          {tab === 'places' && <Lugares slots={slots} readyClips={readyClips} editSlot={editSlot} patchVar={patchVar} openFr={openFr} setOpenFr={setOpenFr} tryPose={tryPose} fire={fire} flagApi={flagApi} lib={lib} />}
          {tab === 'phys' && <Fisica post={postBc} frame={() => (document.querySelector('iframe') as HTMLIFrameElement | null)?.contentWindow as (Window & { __mascot?: { stats?: () => unknown } }) | null} />}
        </div>

        {info?.editable && (tab === 'edit' || tab === 'legs') && (
          <div className="foot">
            <input type="text" className="grow" value={saveName} onChange={(e) => setSaveName(e.target.value)} placeholder="nombre de la animación" />
            <button className="btn pri" onClick={save} title="Se guarda solo al tocar cualquier ajuste; este botón fuerza el guardado">Guardar ahora</button>
          </div>
        )}
        <div className="foot dim" style={{ fontSize: 12, padding: '6px 14px', justifyContent: 'space-between' }}>
          <span style={{ color: saved.startsWith('⚠') ? 'var(--warn)' : saved.startsWith('✓') ? 'var(--ok)' : undefined }}>{saved || 'Los cambios se guardan solos'}</span>
          <span>Espacio = play/pausa · ← → = un fotograma · ratón = girar/zoom</span>
        </div>
      </div>
      <Browser
        clips={clips}
        pending={raws.filter((r) => !r.baked).length}
        usedBy={usedBy}
        where={whereIs}
        dupsOf={dupsOf}
        disabled={fl.disabledClips}
        isReady={isReady}
        current={info?.name}
        editable={!!info?.editable}
        lib={lib}
        saveLib={saveLib}
        onPick={(c) => api.current?.loadUrl(c.url, c.name)}
        onReady={setReady}
        onRename={renameClip}
        onDelete={deleteClip}
        onEdit={() => setTab('edit')}
        onFiles={async (fs) => { for (const f of fs) await handleFile(f) }}
        flagApi={flagApi}
      />
    </div>
  )
}
