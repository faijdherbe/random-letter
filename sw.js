const CACHE = 'woordenspel-dobbelsteen-v1';
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
const SHELL = ['./', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL);
    // Lukt three.js nu niet, dan komt het bij het volgende gebruik in de cache.
    await cache.add(THREE_URL).catch(() => {});
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

async function fetchAndStore(cache, request) {
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

// three.js heeft een vaste versie, dus daar gaat de cache voor.
async function fromCacheFirst(request) {
  const cache = await caches.open(CACHE);
  return await cache.match(request) ?? fetchAndStore(cache, request);
}

// Eigen bestanden komen van het netwerk, zodat updates direct zichtbaar zijn.
async function fromNetworkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    return await fetchAndStore(cache, request);
  } catch (error) {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    throw error;
  }
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (request.url === THREE_URL) event.respondWith(fromCacheFirst(request));
  else if (request.url.startsWith(self.registration.scope)) event.respondWith(fromNetworkFirst(request));
});
