// Service worker for order updates on the commissions site

self.addEventListener('push', event => {
  let data = {}
  try { data = event.data ? event.data.json() : {} } catch {}
  event.waitUntil(
    self.registration.showNotification(data.title || 'reokiy commissions', {
      body: data.body || '',
      icon: '/images/logo.png',
      data: { url: data.url || '/c' },
    })
  )
})

self.addEventListener('notificationclick', event => {
  event.notification.close()
  const url = event.notification.data && event.notification.data.url
  // Only a path on this site: the server sends the order page
  if (url && /^\/[^/]/.test(url)) event.waitUntil(clients.openWindow(url))
})
