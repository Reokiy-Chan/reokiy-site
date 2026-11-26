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
  experimental: {
    globalNotFound: true,
    optimizePackageImports: ['recharts', 'd3-geo', 'topojson-client'],
  },
}

export default nextConfig
