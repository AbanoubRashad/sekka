// Service worker for the courier app, registered with scope /{locale}/courier.
// Pages always come from the network (orders must be live); when the network is down the
// courier gets a small offline screen instead of the browser's error page.
// Nothing else is intercepted, so API calls and Realtime are never served from a cache.

const CACHE = "sekka-courier-v2";
const OFFLINE_URL = "/courier/offline.html";
const PRECACHE = [OFFLINE_URL];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(fetch(event.request).catch(() => caches.match(OFFLINE_URL)));
});
