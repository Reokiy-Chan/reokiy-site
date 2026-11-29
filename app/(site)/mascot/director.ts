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
  | 'fishHold' | 'fishWind' | 'fishCast' | 'fishReel' | 'throwWind' | 'throwIt'

let pose: Pose = 'idle'
const subs = new Set<(p: Pose) => void>()

export function setPose(p: Pose): void {
  if (p === pose) return
  pose = p
  subs.forEach((cb) => cb(pose))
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
