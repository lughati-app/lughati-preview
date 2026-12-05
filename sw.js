/* Lughati service worker - shell + content cache */
var VER = 'lughati-71';
var SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png',
  './data/7-app71.js', './data/1-f1.woff2', './data/2-f2.woff2', './data/3-f3.woff2', './data/4-f4.woff2', './data/5-f5.woff2', './data/6-f6.woff2'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(VER).then(function (c) {
      return Promise.all(SHELL.map(function (u) {
        return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (ks) {
      return Promise.all(ks.map(function (k) { return k === VER ? null : caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/lughati-preview/') !== 0) return;

  // content chunks: cache first, fill on first use
  if (url.pathname.indexOf('/data/') !== -1) {
    e.respondWith(
      caches.open(VER).then(function (c) {
        return c.match(req, { ignoreSearch: false }).then(function (hit) {
          if (hit) return hit;
          return fetch(req).then(function (res) {
            if (res && res.ok) c.put(req, res.clone());
            return res;
          }).catch(function () {
            return c.match(req, { ignoreSearch: true }).then(function (h2) {
              return h2 || new Response('', { status: 504, statusText: 'offline' });
            });
          });
        });
      })
    );
    return;
  }

  // page loads: network first, cached shell when offline
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var cp = res.clone();
          caches.open(VER).then(function (c) { c.put('./index.html', cp); });
        }
        return res;
      }).catch(function () {
        return caches.match('./index.html').then(function (h) {
          return h || caches.match('./') || new Response('', { status: 504 });
        });
      })
    );
    return;
  }

  // everything else same-origin: cache first, then network
  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok) {
          var cp = res.clone();
          caches.open(VER).then(function (c) { c.put(req, cp); });
        }
        return res;
      });
    })
  );
});
