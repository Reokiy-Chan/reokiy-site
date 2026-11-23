'use client'

export default function Airi({ text, n }: { text: string; n: number }) {
  return (
    <div className="opwin">
      {/* key restarts the bounce-in whenever airi says something new */}
      <div className="bubble" key={n}>{text}</div>
      <div className="capsule" aria-hidden="true" />
    </div>
  )
}
