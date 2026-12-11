/* Service Worker - Atelier Katalog (PWA Offline Shell + API/AssetLinks Bypass + Sync/Push Ready) */
const CACHE_NAME = 'atelier-katalog-shell-v4';
const APP_SHELL = [
  '/',
  '/index.html',
  '/styles.css',
  '/app.js',
  '/manifest.webmanifest',
  '/konsep-3-geometris-a.png'
];

const OFFLINE_FALLBACK_HTML =
  '<!DOCTYPE html>' +
  '<html lang="id"><head><meta charset="UTF-8">' +
  '<meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<title>Atelier Katalog — Sedang Offline</title>' +
  '<style>' +
  'body{margin:0;min-height:100vh;display:grid;place-items:center;background:#FAF9F6;color:#18181B;font-family:system-ui,-apple-system,sans-serif;padding:24px;}' +
  '.box{max-width:360px;background:#fff;border:1px solid #E7E5E4;border-radius:14px;padding:24px;text-align:center;}' +
  'h1{margin:0 0 8px;font-size:1.15rem;}' +
  'p{margin:0 0 18px;color:#57534E;font-size:.92rem;line-height:1.5;}' +
  'button{background:#18181B;color:#fff;border:0;border-radius:10px;padding:10px 18px;font-size:.9rem;font-weight:600;cursor:pointer;}' +
  '</style></head><body><div class="box">' +
  '<h1>Koneksi Internet Terputus</h1>' +
  '<p>Periksa jaringan internet Anda, lalu muat ulang halaman untuk melihat katalog terbaru.</p>' +
  '<button type="button" onclick="location.reload()">Coba Muat Ulang</button>' +
  '</div></body></html>';

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(APP_SHELL);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys
          .filter(function (key) { return key !== CACHE_NAME; })
          .map(function (key) { return caches.delete(key); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Jangan pernah cache endpoint API dan Digital Asset Links (.well-known)
  if (url.pathname.indexOf('/api/') === 0 || url.pathname.indexOf('/.well-known/') === 0) return;

  // Navigasi halaman: Network-First agar update HTML selalu terbaru, fallback ke cache/offline page
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(function (res) {
          if (res && res.ok) {
            var copy = res.clone();
            caches.open(CACHE_NAME).then(function (cache) {
              cache.put('/index.html', copy);
            });
          }
          return res;
        })
        .catch(function () {
          return caches.match('/index.html').then(function (cached) {
            return cached || new Response(OFFLINE_FALLBACK_HTML, {
              status: 200,
              headers: { 'Content-Type': 'text/html; charset=utf-8' }
            });
          });
        })
    );
    return;
  }

  // Aset statis: Stale-While-Revalidate
  event.respondWith(
    caches.match(req).then(function (cached) {
      var networkPromise = fetch(req)
        .then(function (res) {
          if (res && res.ok && res.type === 'basic') {
            var copy = res.clone();
            caches.open(CACHE_NAME).then(function (cache) {
              cache.put(req, copy);
            });
          }
          return res;
        })
        .catch(function () {
          return cached;
        });

      return cached || networkPromise;
    })
  );
});

// Background Sync: segarkan shell aplikasi saat koneksi kembali normal
self.addEventListener('sync', function (event) {
  if (event.tag === 'sync-katalog-refresh') {
    event.waitUntil(
      caches.open(CACHE_NAME).then(function (cache) {
        return cache.addAll(APP_SHELL);
      }).catch(function () {})
    );
  }
});

// Periodic Background Sync: perbarui aset shell berkala
self.addEventListener('periodicsync', function (event) {
  if (event.tag === 'refresh-katalog-periodic') {
    event.waitUntil(
      caches.open(CACHE_NAME).then(function (cache) {
        return cache.addAll(APP_SHELL);
      }).catch(function () {})
    );
  }
});

// Push Notification handler (pasif, tidak memaksa izin notifikasi di frontend)
self.addEventListener('push', function (event) {
  var title = 'Atelier Katalog';
  var body = 'Ada pembaruan koleksi produk terbaru.';
  if (event.data) {
    try {
      var parsed = event.data.json();
      if (parsed && parsed.title) title = String(parsed.title);
      if (parsed && parsed.body) body = String(parsed.body);
    } catch (_) {
      body = event.data.text() || body;
    }
  }
  event.waitUntil(
    self.registration.showNotification(title, {
      body: body,
      icon: '/pwa/icon-192.png',
      badge: '/pwa/icon-192.png',
      data: { url: '/' }
    })
  );
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var targetUrl = (event.notification && event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
      for (var i = 0; i < clientList.length; i++) {
        if ('focus' in clientList[i]) return clientList[i].focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
    })
  );
});
