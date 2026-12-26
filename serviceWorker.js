const CACHE_NAME = 'two-minute-break-v5.56.0';

const PRECACHE_URLS = [
  '/',
  '/color-tile/',
  '/daily/',
  '/blitz/',
  '/leaderboard/',
  '/profile/',
  '/how-to-play/',
  '/games/2048/',
  '/games/stack-tower-3d/',
  '/games/block-fit/',
  '/games/word-sprint/',
  '/games/marble-tilt-3d/',
  '/games/cube-runner-3d/',
  '/games/world-cricket-league/',
  '/games/memory-pulse/',
  '/games/tile-match/',
  '/games/reaction-tap/',
  '/games/snake-zen/',
  '/manifest.json',
  '/favicon.ico',
  '/favicon.png',
  '/favicon-32x32.png',
  '/apple-touch-icon.png',
  '/images/logo.svg',
  '/images/favicon.png',
  '/images/icons/icon-96x96.png',
  '/images/icons/icon-192x192.png',
  '/images/icons/icon-512x512.png',
  '/images/app-icons/cube-runner-3d.webp',
  '/images/app-icons/snake-zen.webp',
  '/images/app-icons/2048.webp',
  '/images/app-icons/stack-tower-3d.webp',
  '/images/app-icons/word-sprint.webp',
  '/images/app-icons/color-tile.webp',
  '/images/app-icons/marble-tilt-3d.webp',
  '/images/app-icons/world-cricket-league.webp',
  '/images/app-icons/block-fit.webp',
  '/images/app-icons/tile-match.webp',
  '/images/app-icons/memory-pulse.webp',
  '/images/app-icons/reaction-tap.webp',
];

const BYPASS_HOSTS = new Set([
  'api.rajchandra.me',
  'auth.rajchandra.me',
  'pagead2.googlesyndication.com',
  'googleads.g.doubleclick.net',
  'securepubads.g.doubleclick.net',
  'www.googletagmanager.com',
  'www.google-analytics.com',
]);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                (key.startsWith('color-tile-') ||
                  key.startsWith('study-break-') ||
                  key.startsWith('gaming-hub-') ||
                  key.startsWith('two-minutes-break-') ||
                  key.startsWith('two-minute-break-')) &&
                key !== CACHE_NAME
            )
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  let requestUrl;
  try {
    requestUrl = new URL(event.request.url);
  } catch {
    return;
  }

  // Bypass API, identity, AdSense, Google Analytics, and all cross-origin requests
  if (requestUrl.origin !== self.location.origin || BYPASS_HOSTS.has(requestUrl.hostname)) {
    return;
  }

  // Always network-only for version probe
  if (requestUrl.pathname === '/version.json') {
    return;
  }

  const isHashedAsset = requestUrl.pathname.startsWith('/assets/');
  if (isHashedAsset) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(event.request).then((cachedResponse) => {
          if (cachedResponse) return cachedResponse;
          return fetch(event.request).then((networkResponse) => {
            if (networkResponse && networkResponse.ok && networkResponse.type === 'basic') {
              cache.put(event.request, networkResponse.clone());
            }
            return networkResponse;
          });
        })
      )
    );
    return;
  }

  // Network-first HTML and static routes with query-stripped cache key
  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.ok && networkResponse.type === 'basic') {
          const responseToCache = networkResponse.clone();
          const normalizedKey = `${requestUrl.origin}${requestUrl.pathname}`;
          caches.open(CACHE_NAME).then((cache) => cache.put(normalizedKey, responseToCache));
        }
        return networkResponse;
      })
      .catch(async () => {
        const exact = await caches.match(`${requestUrl.origin}${requestUrl.pathname}`);
        if (exact) return exact;
        if (/\/play\/?$/i.test(requestUrl.pathname)) {
          const parentPath = requestUrl.pathname.replace(/play\/?$/i, '');
          return caches.match(`${requestUrl.origin}${parentPath}`);
        }
        return undefined;
      })
  );
});
