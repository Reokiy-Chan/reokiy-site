import { notFound } from 'next/navigation'
import StickerLab from './StickerLab'

// Spike: current vs "sticker" mascot look, full body and close-ups. Dev only unless NEXT_PUBLIC_LAB=1.
export default function StickerLabPage() {
  if (process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_LAB !== '1') notFound()
  return <StickerLab />
}
