/// <reference lib="webworker" />
// Page de secours hors ligne uniquement : aucune donnée de l'API n'est mise en cache.
declare const self: ServiceWorkerGlobalScope;
const CACHE = 'tournoyons-offline-v1';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.add('/hors-ligne.html')).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(async () => (await caches.match('/hors-ligne.html')) ?? Response.error()));
});
