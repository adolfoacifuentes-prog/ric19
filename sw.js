// Service worker: guarda la app en el teléfono para que funcione sin internet en terreno.
// Al cambiar cualquier archivo de la app, subir VERSION para que los equipos descarguen la nueva.
const VERSION = 'ric19-v14';
const ARCHIVOS = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/db.js', 'js/util.js', 'js/normas.js', 'js/modelo.js', 'js/pdf.js',
  'icons/icono.svg', 'icons/icono-192.png', 'icons/icono-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Primero internet (siempre la última versión); sin señal o si tarda más de 4 s, la copia guardada.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async (c) => {
    const guardada = () => c.match(e.request, { ignoreSearch: true });
    try {
      // cache: 'no-cache' = siempre preguntar al servidor si hay versión nueva (si no cambió, responde 304 rápido).
      const r = await Promise.race([fetch(e.request, { cache: 'no-cache' }),new Promise((_, mal) => setTimeout(() => mal(new Error('lento')), 4000))]);
      if (r.ok) c.put(e.request, r.clone());
      return r;
    } catch {
      return (await guardada()) || Response.error();
    }
  }));
});
