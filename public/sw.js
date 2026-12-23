// GODDLC service worker: caches the app shell, static assets and GET API
// responses so decks can be studied offline after the first visit.

const CACHE = 'goddlc-v2'
const SHELL = ['/', '/favicon.svg', '/manifest.webmanifest']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .catch(() => {})
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // API: network first, fall back to the last cached response offline.
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone()
            caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {})
          }
          return response
        })
        .catch(async () => (await caches.match(request)) || Response.json({ error: 'offline', message: 'You are offline and this data is not cached yet.' }, { status: 503 })),
    )
    return
  }

  // Course/TD PDFs and their page thumbnails: cache when fetched so they
  // stay available offline (get their own cache entry, never the '/' shell).
  if (url.pathname.startsWith('/sources/')) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone()
              caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {})
            }
            return response
          }),
      ),
    )
    return
  }

  // Page navigation: fresh when online, cached HTML shell when offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if ((response.headers.get('content-type') || '').includes('text/html')) {
            const copy = response.clone()
            caches.open(CACHE).then((cache) => cache.put('/', copy)).catch(() => {})
          }
          return response
        })
        .catch(async () => (await caches.match(request)) || (await caches.match('/')) || Response.error()),
    )
    return
  }

  // Hashed assets, icons, fonts: cache first.
  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone()
            caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {})
          }
          return response
        }),
    ),
  )
})
