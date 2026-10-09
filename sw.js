/* TaskFlow service worker — offline app shell cache.
   Bump CACHE whenever index.html, fonts or the manifest change so installed apps pick them up;
   activate() deletes every older cache (v1 also held API responses, which this version never stores). */
const CACHE = 'taskflow-v2';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './fonts/commissioner-latin-wght-normal.woff2'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

// Only same-origin, non-API, unauthenticated GETs are ever cached. Account and task data (/api/*),
// the realtime socket and anything carrying an Authorization header always go straight to the network.
function cacheable(req, url) {
  if (req.method !== 'GET') return false;
  if (url.origin !== self.location.origin) return false;
  if (url.pathname.includes('/api/') || url.pathname.endsWith('/ws')) return false;
  if (req.headers.has('Authorization')) return false;
  return true;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (!cacheable(req, url)) return;
  // Network-first for navigations (fresh app), fall back to cache offline.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put('./index.html', copy)).catch(() => {}); }
        return res;
      }).catch(() => caches.match('./index.html'))
    );
    return;
  }
  // Cache-first for static files (fonts, manifest); only successful same-origin responses are stored.
  e.respondWith(
    caches.match(req).then((cached) => cached || fetch(req).then((res) => {
      if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); }
      return res;
    }).catch(() => cached))
  );
});
