/* Moaz Voice service worker — offline cache of the app + Arabic voice clips */
const CACHE = 'moazvoice-v4';
const SHELL = ['./', './index.html', './app.js', './manifest.json', './voice/manifest.json'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    fetch('voice/manifest.json')
      .then((r) => r.json())
      .then((m) => [...SHELL, ...Object.values(m.clips || {}), ...Object.values(m.numbers || {})].map((f) => f.startsWith('voice/') ? f : 'voice/clips/' + f))
      .catch(() => SHELL)
      .then((files) => caches.open(CACHE).then((c) => c.addAll(files)))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* network-first for same-origin; external API calls pass straight through */
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request).then((hit) => hit || Response.error()))
  );
});
