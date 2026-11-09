const SHELL_CACHE = 'project-manager-mobile-shell-v1'

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE)
    const response = await fetch('/', { cache: 'no-store' })
    if (!response.ok) throw new Error('Unable to load the mobile app shell.')
    await cache.put('/', response.clone())

    const html = await response.text()
    const assets = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)]
      .map((match) => new URL(match[1], self.location.origin).href)
    await cache.addAll([
      '/manifest.webmanifest',
      '/mobile-icon-192.png',
      '/mobile-icon-512.png',
      ...assets
    ])
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter((key) => key.startsWith('project-manager-mobile-shell-') && key !== SHELL_CACHE).map((key) => caches.delete(key)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return

  event.respondWith((async () => {
    const cache = await caches.open(SHELL_CACHE)
    try {
      const response = await fetch(event.request, { cache: 'no-store' })
      if (response.ok && url.pathname !== '/sw.js') {
        await cache.put(event.request, response.clone())
      }
      return response
    } catch (error) {
      const cachedResponse = await cache.match(event.request)
      if (cachedResponse) return cachedResponse
      if (event.request.mode === 'navigate') {
        const appShell = await cache.match('/')
        if (appShell) return appShell
      }
      throw error
    }
  })())
})
