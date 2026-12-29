// Guarda só a casca do app para abrir rápido. Os dados nunca ficam em cache.
const CACHE = 'casamento-v5';
const CASCA = ['./', 'index.html', 'estilo.css', 'app.js', 'config.js', 'vendor/supabase.js', 'fonte/JuniorCursiva.woff2', 'manifest.webmanifest', 'img/simbolo.png', 'img/monograma.png', 'img/pedra.png', 'img/cachoeira.png', 'img/lirio.png', 'icones/simbolo-192.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CASCA)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copia)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
