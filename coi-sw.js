/* ==========================================================================
   Learn Academy — Cross-Origin Isolation & MySQL WASM Same-Origin Proxy SW
   Used on static hosts (GitHub Pages) where custom COOP/COEP headers and
   vendor/mysql-wasm binaries are unavailable:
   1. Injects COOP/COEP headers on base-de-donnees.html & scripts so
      window.crossOriginIsolated === true (required for SharedArrayBuffer).
   2. Proxies /vendor/mysql-wasm/* from Railway as same-origin responses
      (required for Emscripten pthread sub-workers) with CacheStorage caching.
   ========================================================================== */
const RAILWAY_ORIGIN = 'https://java-academy-production.up.railway.app';
const MYSQL_CACHE = 'learn-academy-mysql-wasm-0.4.0';

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys
          .filter(function (k) { return k.startsWith('learn-academy-mysql-wasm-') && k !== MYSQL_CACHE; })
          .map(function (k) { return caches.delete(k); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

function withIsolationHeaders(res, isDocument) {
  const headers = new Headers(res.headers);
  if (isDocument) headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  headers.set('Cross-Origin-Embedder-Policy', 'credentialless');
  headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers: headers
  });
}

async function handleMysqlAsset(req, url) {
  const idx = url.pathname.indexOf('/vendor/mysql-wasm/');
  const remoteUrl = RAILWAY_ORIGIN + url.pathname.slice(idx);
  const cache = await caches.open(MYSQL_CACHE);
  const cached = await cache.match(remoteUrl);
  if (cached) return withIsolationHeaders(cached, false);

  const upstream = await fetch(remoteUrl, { mode: 'cors', credentials: 'omit' });
  if (!upstream.ok) return upstream;

  // Rebuild clean response (stripping Content-Encoding since fetch already decoded Brotli)
  const cleanHeaders = new Headers();
  const ct = upstream.headers.get('content-type');
  if (ct) cleanHeaders.set('Content-Type', ct);
  cleanHeaders.set('Cache-Control', 'public, max-age=31536000, immutable');
  cleanHeaders.set('Cross-Origin-Embedder-Policy', 'credentialless');
  cleanHeaders.set('Cross-Origin-Resource-Policy', 'same-origin');

  const buf = await upstream.arrayBuffer();
  const out = new Response(buf, { status: 200, headers: cleanHeaders });
  cache.put(remoteUrl, out.clone()).catch(function () {});
  return out;
}

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.cache === 'only-if-cached' && req.mode !== 'same-origin') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 1. Same-origin proxy for MySQL 9.7 WebAssembly engine files (GitHub Pages -> Railway)
  if (url.pathname.indexOf('/vendor/mysql-wasm/') !== -1) {
    event.respondWith(handleMysqlAsset(req, url));
    return;
  }

  // 2. Inject COOP/COEP headers on base-de-donnees.html & same-origin scripts/workers
  const isBddPage = req.mode === 'navigate' && /\/base-de-donnees\.html$/i.test(url.pathname);
  const isScript = req.destination === 'script' || req.destination === 'worker' || /\.(js|mjs)$/i.test(url.pathname);
  if (!isBddPage && !isScript) return;

  event.respondWith(
    fetch(req).then(function (res) {
      if (!res || res.status === 0) return res;
      return withIsolationHeaders(res, isBddPage);
    })
  );
});
