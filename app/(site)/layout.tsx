import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'reokiy',
}

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
