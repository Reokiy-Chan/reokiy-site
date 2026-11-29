import { notFound } from 'next/navigation'

// Avatar sandbox. The assets in public/lab/airi are paid/licensed and gitignored (fill with `python tools/avatar.py lab`),
// so this route only exists in dev unless NEXT_PUBLIC_LAB=1.
export default function Lab() {
  if (process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_LAB !== '1') notFound()
  return (
    <iframe
      src="/lab/airi/outfits.html?inspect"
      title="Airi sandbox"
      style={{ display: 'block', width: '100vw', height: '100vh', border: 0 }}
    />
  )
}
