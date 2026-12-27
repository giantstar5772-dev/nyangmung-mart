/* NyangMung Mart Empire v4.0 — v3 오프라인 캐시 정리용 서비스 워커
   v4 페이지(index.html)는 서비스 워커를 등록하지 않는다.
   이전 v3 방문자에게 남아 있는 캐시 우선 서비스 워커를 내리고,
   v3 캐시를 비운 뒤 새 v4 페이지를 네트워크에서 받게 한다. */
self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.registration.unregister(); })
      .then(function () { return self.clients.matchAll({ type: 'window' }); })
      .then(function (clients) {
        clients.forEach(function (c) {
          try { c.navigate(c.url); } catch (e) {}
        });
      })
  );
});
