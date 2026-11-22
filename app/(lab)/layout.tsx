import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'lab • reokiy',
  robots: { index: false, follow: false },
}

export default function LabLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: '#16131a', color: '#e8e2f0', fontFamily: 'system-ui, sans-serif' }}>
        {children}
      </body>
    </html>
  )
}
