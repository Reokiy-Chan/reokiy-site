import './globals.css'
import type { Metadata } from 'next'
import NotFound from './(legacy)/not-found'

export const metadata: Metadata = {
  title: '404 • reokiy',
}

export default function GlobalNotFound() {
  return (
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5" />
        <link rel="icon" href="/images/logo.png" type="image/png" />
      </head>
      <body>
        <NotFound />
      </body>
    </html>
  )
}
