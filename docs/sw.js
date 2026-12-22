// Keeps the app itself on the iPhone, so that it opens without a connection. A new version waits until the person starts it.
const NAME = 'zentrale-0691c350195e', FILES = ["./","css/app.css","css/phone.css","img/logo.svg","js/vendor/preact-htm.js","js/sync.js","js/bridge.js","js/icons.js","js/data.js","js/store.js","js/ui.js","js/charts.js","js/live.js","js/iphone.js","js/start.js","js/views.js","js/video.js","js/app.js","js/jsqr.js","img/icon-180.png","img/icon-192.png","img/icon-512.png","manifest.webmanifest"];
addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== NAME) await caches.delete(k); await clients.claim(); })()));
addEventListener('message', e => { if (e.data === 'go') skipWaiting(); });
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(NAME).then(async c => await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true }) || fetch(e.request)));
});
