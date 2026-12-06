const CACHE_NAME = 'agenda-plus-v14';
const ASSETS = [
    './',
    './index.html',
    './css/style.css?v=14',
    './js/app.js?v=14',
    './js/ui.js?v=14',
    './js/storage.js?v=14',
    './js/backup.js?v=14',
    './js/calendar.js?v=14',
    './js/finance.js?v=14',
    './js/report.js?v=14',
    './js/google-sync.js?v=14',
    './manifest.json',
    './icons/icon-192.png',
    './icons/icon-512.png'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
    );
    self.skipWaiting();
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(keys =>
            Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
        )
    );
    self.clients.claim();
});

self.addEventListener('fetch', event => {
    const url = new URL(event.request.url);
    const isPage = event.request.mode === 'navigate' ||
        url.pathname.endsWith('.html') || url.pathname.endsWith('/');
    if (isPage) {
        // Páginas: tenta a rede primeiro para a atualização chegar limpa,
        // e usa o cache só quando estiver offline.
        event.respondWith(
            fetch(event.request).then(response => {
                const copy = response.clone();
                caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
                return response;
            }).catch(() => caches.match(event.request))
        );
        return;
    }
    event.respondWith(
        caches.match(event.request).then(response => response || fetch(event.request))
    );
});
