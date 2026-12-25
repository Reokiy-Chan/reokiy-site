const dev = process.env.NODE_ENV !== 'production'
const enforcePreviewResources = process.env.VERCEL_ENV === 'preview' && process.env.CSP_ENFORCE_PREVIEW === '1'

// Enforce the structural policy while the WebGL, worker and third-party resource policy is evaluated separately.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' ${dev ? "'unsafe-eval' " : ''}https://challenges.cloudflare.com`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com",
  "media-src 'self' blob: data: https:",
  "connect-src 'self' blob: data: https: wss:",
  "worker-src 'self' blob:",
  "frame-src 'self' https://challenges.cloudflare.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join('; ')

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' }, // the dev animation studio is framed by its own origin
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' }, // https only; browsers ignore it on http://localhost
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), accelerometer=(), gyroscope=(), magnetometer=(), interest-cohort=()' },
  { key: 'Content-Security-Policy', value: enforcePreviewResources ? csp : "object-src 'none'; base-uri 'self'; frame-ancestors 'self'" },
  ...(!enforcePreviewResources ? [{ key: 'Content-Security-Policy-Report-Only', value: csp }] : []),
  { key: 'rating', value: 'adult' }, // SafeSearch label, also for the images and videos
]
const noindex = [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }]

/** @type {import('next').NextConfig} */
const nextConfig = {
  // dev only: lets the tunnels (cloudflare quick tunnel, localhost.run) load dev assets
  allowedDevOrigins: ['commissions.localhost', '**.lhr.life', '*.trycloudflare.com'],
  compress: true,
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  images: {
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 86400,
  },
  // these were .jpg until 2026-12-21: saved redeem rewards or old links may still ask for them
  async redirects() {
    return [{ source: '/images/journey/:name.jpg', destination: '/images/journey/:name.webp', permanent: true }]
  },
  async headers() {
    // Mascot assets: texture names carry a content hash (immutable); the GLB and mats.json keep their name, so a week plus a revalidating tail.
    return [
      { source: '/(.*)', headers: securityHeaders },
      // nothing private is indexed; neither are preview deployments or the *.vercel.app copy of production
      ...['/admin/:path*', '/api/:path*', '/lab/:path*'].map((source) => ({ source, headers: noindex })),
      ...(process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production' ? [{ source: '/(.*)', headers: noindex }] : []),
      { source: '/(.*)', has: [{ type: 'host', value: '.*\\.vercel\\.app' }], headers: noindex },
      { source: '/mascot/:outfit/tex/:file', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: '/mascot/:outfit/:file', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' }] },
      // clips and pictures were revalidated on every visit (max-age=0): a day of cache, then refreshed in the background
      { source: '/anim/ready/:file', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=2592000' }] },
      { source: '/images/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=2592000' }] },
    ]
  },
  // lab routes are dev tools that touch public/ via fs at runtime; without this the tracer bundles the whole project (1.65 GB) into each function
  outputFileTracingExcludes: {
    '/lab/**': ['./public/**', './data/**', './art/**', './.git/**', './.anim-trash/**', './services/**', './.crew/**', './.claude/**', './.superpowers/**', './workflow/**', './tools/**', './docs/**'],
  },
  experimental: {
    globalNotFound: true,
    optimizePackageImports: ['recharts', 'd3-geo', 'topojson-client'],
  },
}

export default nextConfig
