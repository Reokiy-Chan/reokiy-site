'use client'
// Airi at the console: the 3D her (the same mascot stage the site uses) in the operator window, plus her speech bubble.
// Without WebGL, on touch screens or with the kill switch the dashed capsule shows instead (the slot's body).
import MascotSlot from '@/app/(site)/components/MascotSlot'

export default function Airi({ text, n }: { text: string; n: number }) {
  return (
    <div className="opwin">
      {/* key restarts the bounce-in whenever airi says something new */}
      <div className="bubble" key={n}>{text}</div>
      <MascotSlot id="admin-airi" w={150} h={190} shot="bust" fade="bottom" label="" />
    </div>
  )
}
