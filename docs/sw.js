// Keeps the app itself on the iPhone, so that it opens without a connection. A new version waits until the person starts it.
const NAME = 'zentrale-298053f3568e', FILES = ["./","img/z/g0.webp","img/z/g1.webp","img/z/g10.webp","img/z/g11.webp","img/z/g2.webp","img/z/g3.webp","img/z/g4.webp","img/z/g5.webp","img/z/g6.webp","img/z/g7.webp","img/z/g8.webp","img/z/g9.webp","img/z/k.webp","img/z/m-ig.webp","img/z/m-sc.webp","img/z/m-tt.webp","img/z/m-tw.webp","img/z/m-x.webp","img/z/m-yt.webp","css/app.css","css/create.css","css/home.css","css/radar.css","css/shelves.css","css/tabs.css","css/phone.css","img/logo.svg","js/vendor/preact-htm.js","js/sync.js","js/bridge.js","js/signal.js","js/icons.js","js/motion.js","js/data.js","js/store.js","js/ui.js","js/charts.js","js/live.js","js/iphone.js","js/start.js","js/views.js","js/shelves.js","js/create.js","js/home.js","js/radar.js","js/video.js","js/tabs.js","js/shell.js","js/app.js","js/jsqr.js","img/icon-180.png","img/icon-192.png","img/icon-512.png","manifest.webmanifest"];
addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== NAME) await caches.delete(k); await clients.claim(); })()));
addEventListener('message', e => { if (e.data === 'go') skipWaiting(); });
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(NAME).then(async c => await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true }) || fetch(e.request)));
});
