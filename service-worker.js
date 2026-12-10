// Offline support: cache the app shell and serve it when the network is down.
// Network first, so a deploy shows up on the next load. Bump CACHE when the asset list changes.
const CACHE = 'liahona-shell-v8';
const ASSETS = [
  './', 'index.html', 'tokens.css', 'styles.css', 'screens.css', 'app.js', 'firebase.js', 'classify.mjs', 'corpus.mjs',
  'manifest.webmanifest', 'icon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-512-maskable.png',
];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS))));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then(r => {
        const copy = r.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
        return r;
      })
      .catch(() => caches.match(e.request))
  );
});
