import { notFound } from 'next/navigation'
import AnimLab from './AnimLab'

// Mocap clip viewer. Same gating as /lab: dev only unless NEXT_PUBLIC_LAB=1.
export default function AnimLabPage() {
  if (process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_LAB !== '1') notFound()
  return <AnimLab />
}
