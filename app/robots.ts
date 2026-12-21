import { MetadataRoute } from 'next'
import { SITE_URL } from './lib/seo'

// Served on both hosts. Private pages also send noindex (metadata and next.config headers).
export default function robots(): MetadataRoute.Robots {
  return {
    // /api/collabs is what the collabs section draws from when a crawler renders the page
    rules: { userAgent: '*', allow: ['/', '/api/collabs'], disallow: ['/admin', '/api', '/forreo', '/lab'] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
