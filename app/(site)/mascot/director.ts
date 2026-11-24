// Which pose the 3D mascot should hold. The stage listens and forwards it to her animation.
export type Pose = 'idle' | 'holdSign' | 'leanIn' | 'tapGlass' | 'flail' | 'stareTry' | 'boopBack'
  | 'leanSign' | 'pressGlass' | 'waveGlass' | 'sitLogo' | 'rubHead' | 'waveHero'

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
