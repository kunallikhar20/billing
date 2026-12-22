// Service Worker for Ravi Saoji Bhojnalay POS
// Handles offline cache memory, asset precaching, and network fallback

const CACHE_NAME = 'rsb-pos-cache-v5';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  'https://cdn.tailwindcss.com',
  'https://fonts.googleapis.com/css2?family=Libre+Baskerville:wght@400;700&family=Playfair+Display:ital,wght@0,900;1,900&family=Montserrat:wght@300;400;700;900&family=Noto+Sans+Devanagari:wght@400;700;900&display=swap'
];

// 1. Install & Cache Core Assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch((err) => {
        console.warn('Pre-caching non-fatal warning:', err);
      });
    }).then(() => self.skipWaiting())
  );
});

// 2. Activate & Purge Old Cache Versions
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// 3. Fetch Strategy: Network-first with Cache fallback; never cache Vite dev chunks/HMR modules
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // Skip non-GET requests or Firebase Firestore backend data traffic
  if (request.method !== 'GET') return;
  if (url.hostname.includes('firestore.googleapis.com') || 
      url.hostname.includes('identitytoolkit.googleapis.com') ||
      url.hostname.includes('firebaseio.com') ||
      url.pathname.startsWith('/api/')) {
    return;
  }

  // CRITICAL: Never intercept/cache Vite dev server modules or pre-bundled deps
  // Caching different ?v= hashes of react / react-dom causes duplicate React instances!
  if (url.pathname.startsWith('/node_modules/') ||
      url.pathname.startsWith('/@vite/') ||
      url.pathname.startsWith('/@react-refresh') ||
      url.pathname.startsWith('/@fs/') ||
      url.pathname.startsWith('/@id/') ||
      url.pathname.endsWith('.tsx') ||
      url.pathname.endsWith('.ts') ||
      url.searchParams.has('v') ||
      url.searchParams.has('t')) {
    return;
  }

  // Navigation requests: Network-First (bypassing HTTP cache) so published updates appear immediately
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(new Request(request, { cache: 'no-cache' }))
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match('/index.html') || await caches.match('/');
          return cached || new Response('Offline - Ravi Saoji Billing', { headers: { 'Content-Type': 'text/html' } });
        })
    );
    return;
  }

  // Static Assets (Production /assets/*, Fonts, Manifest, CSS): Network-First with Cache fallback
  event.respondWith(
    fetch(request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const copy = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return networkResponse;
      })
      .catch(async () => {
        return await caches.match(request);
      })
  );
});

// 4. Message listener for cache management
self.addEventListener('message', (event) => {
  if (event.data && event.data.action === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data && event.data.action === 'CLEAR_CACHE') {
    caches.keys().then((keys) => {
      keys.forEach((key) => caches.delete(key));
    });
  }
});
