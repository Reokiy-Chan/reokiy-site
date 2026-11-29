import { notFound } from 'next/navigation'
import MascotLab from './MascotLab'

// Mascot material test page. Same gating as /lab: dev only unless NEXT_PUBLIC_LAB=1.
export default function MascotLabPage() {
  if (process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_LAB !== '1') notFound()
  return <MascotLab />
}
