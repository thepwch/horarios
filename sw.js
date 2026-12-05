// Service worker: red primero (así cada push se ve de inmediato) y caché solo como respaldo sin conexión.
const CACHE = 'horarios-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
    const req = e.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    // Solo archivos de la app y la librería de Firebase; nunca las llamadas a la base de datos
    const esPropio = url.origin === self.location.origin;
    const esLibreria = url.hostname === 'www.gstatic.com' || url.hostname.endsWith('fonts.googleapis.com') || url.hostname.endsWith('fonts.gstatic.com');
    if (!esPropio && !esLibreria) return;

    e.respondWith(
        fetch(req)
            .then(resp => {
                if (resp && (resp.ok || resp.type === 'opaque')) {
                    const copia = resp.clone();
                    caches.open(CACHE).then(c => c.put(req, copia));
                }
                return resp;
            })
            .catch(() => caches.match(req))
    );
});
