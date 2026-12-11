// Salud en Familia: guarda la app para que abra sin internet
const V = 'salud-familia-v23';
const CORE = ['./', 'index.html', 'app.js', 'protocolos.js', 'trasplante.js', 'jspdf.umd.min.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'aprobaciones.json'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE.map(x => new Request(x, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('salud-familia-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url); if (u.origin !== location.origin) return;
  // Primero internet (para recibir cambios y aprobaciones del Dr.), si no hay, la copia guardada
  e.respondWith(fetch(r, { cache: 'no-cache' }).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(u.pathname.endsWith('aprobaciones.json') ? new Request(u.origin + u.pathname) : r, cp)); } return res; })
    .catch(() => caches.match(u.pathname.endsWith('aprobaciones.json') ? new Request(u.origin + u.pathname) : r, { ignoreSearch: true }).then(m => m || caches.match('index.html'))));
});
