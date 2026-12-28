// SV - Voladura (taladros largos y frentes): guarda la app en el teléfono para usarla sin internet
// Abre siempre desde la copia guardada (al instante, con o sin señal) y busca la versión nueva por detrás:
// en mina, con señal débil, la red no responde y antes la app se quedaba esperando sin abrir.
const CACHE = 'sv-secuenciador-v148';
const FILES = ['./', './index.html', './sv.html', './frentes.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-512-maskable.png', './apple-touch-icon.png', './favicon-32.png'];
const WAIT = 4000; // ms máximos esperando a la red cuando no hay copia guardada

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => fetch(new Request(f, { cache: 'reload' })).then(r => { if (r.ok) return c.put(f, r); }).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // la copia anterior se borra solo cuando la nueva ya tiene sv.html; si no, se queda para no perder la app
  e.waitUntil(caches.open(CACHE).then(c => c.match('./sv.html')).then(ok => ok ? caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))) : null).then(() => self.clients.claim()));
});

const conTiempo = (p, ms) => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('sin señal')), ms); p.then(r => { clearTimeout(t); ok(r); }, er => { clearTimeout(t); no(er); }); });
const guardada = req => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? caches.match('./index.html') : undefined))
  .then(r => r || caches.keys().then(ks => ks.reduce((p, k) => p.then(x => x || caches.open(k).then(c => c.match(req, { ignoreSearch: true }))), Promise.resolve(undefined))));
const traer = req => fetch(req).then(r => { if (r && r.ok && r.type === 'basic') { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); } return r; });

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(guardada(req).then(r => {
    if (r) { e.waitUntil(traer(req).catch(() => {})); return r; } // copia al instante, actualiza por detrás
    return conTiempo(traer(req), WAIT).catch(() => guardada(req).then(x => x || new Response('Sin conexión y sin copia guardada. Abre la app una vez con señal.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })));
  }));
});
