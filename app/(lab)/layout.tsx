import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

export const metadata: Metadata = {
  title: 'lab • reokiy',
  robots: { index: false, follow: false },
}

export default function LabLayout({ children }: { children: React.ReactNode }) {
  // mock-ups and the animation studio are not published: 404 in production unless NEXT_PUBLIC_LAB=1
  if (process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_LAB !== '1') notFound()
  return (
    <html lang="en">
      <body style={{ margin: 0, background: '#16131a', color: '#e8e2f0', fontFamily: 'system-ui, sans-serif' }}>
        {children}
      </body>
    </html>
  )
}
