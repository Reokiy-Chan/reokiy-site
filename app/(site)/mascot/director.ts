// Which pose the 3D mascot should hold. The stage listens and forwards it to her animation.
export type Pose = 'idle' | 'holdSign' | 'leanIn' | 'tapGlass' | 'flail' | 'stareTry' | 'boopBack'
  | 'leanSign' | 'pressGlass' | 'waveGlass' | 'sitLogo' | 'rubHead' | 'waveHero'
  // trip between sections
  | 'runSkid' | 'dropSquash' | 'rideIn' | 'outOfBreath' | 'walkOff' | 'sleepTurntable' | 'yawnArrive'
  // commissions
  | 'takeTag' | 'readTag' | 'ladderDown' | 'countCash' | 'slamDrawer' | 'staple' | 'dozeCounter'
  // raffles
  | 'crank' | 'catchCapsule' | 'openCapsule' | 'magnifier' | 'digDome' | 'kickCrank' | 'rollAway'
  // links
  | 'reachRow' | 'plugCord' | 'paperPlane' | 'footFlick' | 'cheekyCover' | 'blush' | 'holdCup' | 'backAlready' | 'sitWave'
  // gags
  | 'knockScreen' | 'hangNav' | 'dropFall'
  // countdown room (her shadow)
  // family sheet: what each member does while her sheet is open
  | 'famShiro' | 'famScarlet' | 'famSakura'
  | 'fishHold' | 'fishWind' | 'fishCast' | 'fishReel' | 'throwWind' | 'throwIt'

let pose: Pose = 'idle'
const subs = new Set<(p: Pose) => void>()

let held = false
/** Dev preview: freeze the pose so the page's own timers cannot change it; holdPose(null) lets go. */
export function holdPose(p: Pose | null): void {
  if (p === null) {
    held = false
    return setPose('idle')
  }
  held = true
  if (p === pose) return
  pose = p
  subs.forEach((cb) => cb(pose))
}

/** The page action (gag / moment id, e.g. 'gag:agegate') that set the current pose; '' = anonymous. Slots are keyed `pose@action` (clips.ts). */
let ctx = ''
export function setPose(p: Pose): void {
  if (held) return
  ctx = ''
  if (p === pose) return
  pose = p
  subs.forEach((cb) => cb(pose))
}
/** setPose on behalf of a named action: its own slot `pose@action` decides the clip. */
export function setPoseFor(action: string, p: Pose): void {
  if (held) return
  const changed = ctx !== action
  ctx = action // before the subscribers run: they resolve `pose@action` with it
  if (p === pose) {
    if (changed) subs.forEach((cb) => cb(pose)) // same pose, another action: its own slot decides the clip
    return
  }
  pose = p
  subs.forEach((cb) => cb(pose))
}
export function getPoseCtx(): string {
  return ctx
}
/** Studio only: set the action context without changing the pose. */
export function setPoseCtx(action: string): void {
  ctx = action
}

export function getPose(): Pose {
  return pose
}

export function onPose(cb: (p: Pose) => void): () => void {
  subs.add(cb)
  return () => {
    subs.delete(cb)
  }
}

if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') {
  const w = window as unknown as { __setPose?: (p: Pose) => void; __pose?: () => Pose }
  w.__setPose = setPose
  w.__pose = getPose
}

// The twin: a second her that pops into gag slots marked data-twin (the idle knock), so the one in the section stays put.
let twinPose: Pose = 'idle'
const twinSubs = new Set<(p: Pose) => void>()

export function setTwinPose(p: Pose): void {
  if (p === twinPose) return
  twinPose = p
  twinSubs.forEach((cb) => cb(twinPose))
}

export function getTwinPose(): Pose {
  return twinPose
}

export function onTwinPose(cb: (p: Pose) => void): () => void {
  twinSubs.add(cb)
  return () => {
    twinSubs.delete(cb)
  }
}

// Recorded mocap clips (made in /lab/anim). While a sequence plays it drives the whole body over the procedural poses.
// Clips in a sequence overlap by `fade` seconds and cross-blend, so one-shots chain without a cut.
export type ClipData = { fps: number; frames: number; hips?: number[]; q: Record<string, number[]> }
export type ClipSeq = { clips: ClipData[]; fade: number; loop: boolean; onEnd?: () => void }
let seq: ClipSeq | null = null
const clipSubs = new Set<(c: ClipSeq | null) => void>()

/** Play one clip or a chain. `loop` repeats the whole chain (the last clip blends into the first). `fade` = blend seconds (default 0.25; 0 for a single looping clip). */
export function setClip(c: ClipData | ClipData[] | null, o: { fade?: number; loop?: boolean; onEnd?: () => void } = {}): void {
  const clips = c ? (Array.isArray(c) ? c : [c]) : []
  const mine: ClipSeq = { clips, fade: o.fade ?? (clips.length > 1 || o.loop || clips.length === 1 ? 0.25 : 0), loop: o.loop ?? clips.length === 1, onEnd: () => { if (seq === mine) seq = null; o.onEnd?.() } }
  seq = clips.length ? mine : null
  clipSubs.forEach((cb) => cb(seq))
}

export function getClip(): ClipSeq | null {
  return seq
}

export function onClip(cb: (c: ClipSeq | null) => void): () => void {
  clipSubs.add(cb)
  return () => {
    clipSubs.delete(cb)
  }
}

/** Camera override while a pose is active (set by /lab/anim slots): lets a full-body clip be framed as a close-up, shifted or turned. */
export type Framing = { shot?: 'full' | 'bust' | 'face' | 'legs' | 'glass'; zoom?: number; dx?: number; dy?: number; yaw?: number; layer?: 'over' | 'under' | 'web' }
/** Poses that are drawn in front of the page UI by default (the +18 glass act: she is behind the screen glass, on top of everything). A variant can still pick another layer. */
export const FOREGROUND: Pose[] = ['leanIn', 'tapGlass', 'pressGlass', 'waveGlass']
/** Foreground pairs by action: the +18 launch («aspavientos») continues the glass act, so it is in front too; elsewhere `flail` is a normal in-page pose. Accepts a pose or a `pose@action` key. */
export const FOREGROUND_KEYS: string[] = ['flail@gag:agegate']
export const isFgKey = (key: string): boolean => (FOREGROUND as string[]).includes(key.split('@')[0]) || FOREGROUND_KEYS.includes(key)
let framing: Framing | null = null
const frSubs = new Set<(f: Framing | null) => void>()
export function setFraming(f: Framing | null): void {
  framing = f
  frSubs.forEach((cb) => cb(f))
}
export function getFraming(): Framing | null {
  return framing
}
export function onFraming(cb: (f: Framing | null) => void): () => void {
  frSubs.add(cb)
  return () => {
    frSubs.delete(cb)
  }
}

let sleeping = false
/** Dev preview: the studio puts the hidden preview to sleep (no drawing) and wakes it when shown. */
export const isSleeping = () => sleeping
export function setSleeping(b: boolean): void {
  sleeping = b
  if (!b && typeof document !== 'undefined') document.dispatchEvent(new Event('visibilitychange')) // the stage wakes on this
}

/** True inside the /lab/anim preview iframe (named "animlab"): self-running gags stay off there and are triggered by hand. */
export const inLab = () => typeof window !== 'undefined' && window.name === 'animlab'

/** Every place on the site a clip / framing can be assigned to. Slots are keyed by pose, so a pose shared by two places shows in both. */
export type Place = { id: string; label: string; route: string; poses: Pose[] }
export const PLACES: Place[] = [
  { id: 'idle', label: 'Reposo (cuando no hace nada)', route: '/', poses: ['idle'] },
  { id: 'age', label: 'Alerta +18', route: '/?gate', poses: ['leanIn', 'tapGlass', 'pressGlass', 'waveGlass'] },
  { id: 'loader', label: 'Pantalla de carga (4 disposiciones)', route: '/', poses: ['stareTry', 'sitLogo', 'boopBack'] },
  { id: 'arrive', label: 'Llegada y viajes entre secciones', route: '/', poses: ['runSkid', 'dropSquash', 'rideIn', 'outOfBreath', 'walkOff', 'yawnArrive'] },
  { id: 'hero', label: 'Hero (inicio)', route: '/', poses: ['waveHero', 'rubHead', 'sitLogo', 'flail', 'stareTry', 'holdSign', 'leanSign'] },
  { id: 'links', label: 'Links', route: '/', poses: ['reachRow', 'plugCord', 'paperPlane', 'footFlick', 'cheekyCover', 'blush', 'holdCup', 'backAlready', 'sitWave'] },
  { id: 'music', label: 'Música', route: '/', poses: ['sleepTurntable'] },
  { id: 'commissions', label: 'Commissions (en la home)', route: '/', poses: ['takeTag', 'readTag', 'ladderDown', 'countCash', 'slamDrawer', 'staple', 'dozeCounter'] },
  { id: 'raffles', label: 'Raffles', route: '/', poses: ['crank', 'catchCapsule', 'openCapsule', 'magnifier', 'digDome', 'kickCrank', 'rollAway'] },
  { id: 'family', label: 'Family (ficha abierta de cada una)', route: '/', poses: ['famShiro', 'famScarlet', 'famSakura'] },
  { id: 'gags', label: 'Gags (idle knock, colgarse del menú)', route: '/', poses: ['knockScreen', 'hangNav', 'dropFall'] },
  { id: 'countdown', label: 'Sala de cuenta atrás (su sombra)', route: '/?end=36000', poses: ['fishHold', 'fishWind', 'fishCast', 'fishReel', 'throwWind', 'throwIt'] },
  { id: 'c', label: 'Web de commissions (/c)', route: '/c', poses: ['leanSign', 'boopBack', 'cheekyCover', 'flail', 'rubHead', 'blush', 'holdSign', 'magnifier', 'paperPlane', 'reachRow', 'readTag', 'sitWave', 'slamDrawer', 'waveHero', 'dozeCounter', 'staple', 'countCash', 'leanIn', 'takeTag', 'footFlick', 'openCapsule', 'plugCord'] },
  { id: 'tos', label: 'Términos de commissions (/c/tos)', route: '/c/tos', poses: ['countCash', 'dozeCounter', 'leanSign', 'readTag', 'staple'] },
  { id: '404', label: 'Página 404', route: '/no-existe-esta-pagina', poses: ['magnifier', 'digDome', 'holdSign'] },
  { id: 'login', label: 'Login de admin', route: '/admin/login', poses: ['blush', 'crank', 'readTag', 'slamDrawer', 'staple', 'waveHero'] },
  { id: 'profile', label: 'Menú de perfil', route: '/', poses: ['hangNav', 'leanIn', 'reachRow'] },
  { id: 'redeem', label: 'Popup de canje / minijuegos (su gemela al lado)', route: '/', poses: ['magnifier', 'leanIn', 'boopBack', 'waveHero', 'idle'] },
  { id: 'console', label: 'Consola de admin (necesita sesión; reposo según el modo)', route: '/admin', poses: ['idle', 'flail', 'dozeCounter', 'staple', 'openCapsule', 'waveHero'] },
]
export const ROUTES: [string, string][] = [['/', 'Inicio'], ['/?gate', 'Inicio con alerta +18'], ['/?end=36000', 'Sala de cuenta atrás'], ['/c', 'Commissions'], ['/c/tos', 'Términos'], ['/no-existe-esta-pagina', '404'], ['/admin/login', 'Login admin'], ['/admin', 'Consola admin (con sesión)']]
