// evpark app: works offline with the last data it saw. Pages and data come from the network first;
// fonts, pictures and libraries come from the cache first. Video streams are never cached.
const V = 'evpark-v2';
const SHELL = ['./', 'index.html', 'i18n.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'favicon.png', 'cars.json', 'tariffs.json'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || r.headers.has('range') || /\.mp4$/.test(u.pathname)) return;
  if (/\/poi\/[^/]+\/[a-f0-9]{2}\.gz$/.test(u.pathname)) {
    e.respondWith((async () => {
      const hit = await caches.match(r).catch(() => null);
      if (hit) return hit;
      const res = await fetch(r).catch(() => null);
      if (!res || !res.ok || res.status === 204) return new Response(null, {status:204});
      await caches.open(V).then(c => c.put(r, res.clone())).catch(() => {});
      return res;
    })());
    return;
  }
  const fresh = r.mode === 'navigate' || /\.(html|json|webmanifest)$|\/(i18n|place-loader)\.js$/.test(u.pathname) || u.pathname === '/';
  if (fresh) {
    e.respondWith(fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(V).then(k => k.put(r, c)); } return res; })
      .catch(() => caches.match(r).then(m => m || (r.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
  } else {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(V).then(k => k.put(r, c)); } return res; })));
  }
});
