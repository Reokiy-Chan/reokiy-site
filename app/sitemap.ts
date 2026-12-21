import { MetadataRoute } from 'next'
import { SHOP_URL, SITE_URL } from './lib/seo'

// One sitemap for both hosts (allowed: both robots.txt point at it; verify reokiy.com as a domain property).
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE_URL },
    { url: SHOP_URL },
    { url: `${SHOP_URL}/c/tos` },
    { url: `${SITE_URL}/raffles` },
  ]
}
