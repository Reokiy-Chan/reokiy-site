import type { MetadataRoute } from 'next'
import { SITE_DESCRIPTION } from './lib/seo'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'reokiy',
    short_name: 'reokiy',
    description: SITE_DESCRIPTION,
    start_url: '/',
    display: 'browser',
    background_color: '#12030c',
    theme_color: '#12030c',
    icons: [{ src: '/images/icon-192.png', sizes: '192x192', type: 'image/png' }],
  }
}
