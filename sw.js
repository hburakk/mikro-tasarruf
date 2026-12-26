// Önbellekten hemen açılır, internetsiz çalışır. Dosya değiştirince CACHE sürümünü artır; yeni sürüm bir sonraki açılışta gelir.
const CACHE = 'mikro-tasarruf-v1';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'parse.js', 'store.js', 'ui.js', 'voice.js', 'live.js', 'finance.js', 'savings.js', 'data.js', 'font.woff2', 'font-ext.woff2', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
// Aynı adreste başka uygulamalar (Dolabım) da olabilir: yalnızca kendi eski önbelleklerini sil
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('mikro-tasarruf-') && x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    const res = await fetch(e.request);
    if (res.ok) c.put(e.request, res.clone());
    return res;
  }));
});
