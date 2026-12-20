/** @type {import('next-sitemap').IConfig} */
module.exports = {
  siteUrl: 'https://reokiy.com',
  generateRobotsTxt: true, // ahora él lo generará
  robotsTxtOptions: {
    policies: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin', '/api', '/forreo', '/lab'] // rutas que quieras bloquear
      }
    ],
    additionalSitemaps: [
      'https://reokiy.com/sitemap.xml',
    ],
  },
  // private / unpublished routes never go in the sitemap
  exclude: ['/admin', '/admin/*', '/lab', '/lab/*', '/forreo', '/forreo/*', '/api/*'],
  // resto de opciones igual
  changefreq: 'daily',
  priority: 0.7,
  sitemapSize: 5000,
}