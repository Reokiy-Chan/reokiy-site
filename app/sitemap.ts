import { MetadataRoute } from 'next'
import { SHOP_TERMS_URL, SHOP_URL, SITE_URL } from './lib/seo'

// One sitemap for both hosts (allowed: both robots.txt point at it; verify reokiy.com as a domain property).
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE_URL },
    { url: SHOP_URL },
    { url: SHOP_TERMS_URL },
    { url: `${SITE_URL}/raffles` },
  ]
}
