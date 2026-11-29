/* 카페 POS 서비스 워커
 *  - 설치형 앱(standalone) 조건 충족과 정적 파일 오프라인 캐시만 담당한다.
 *  - 주문 저장·조회(POST, Google Apps Script)와 외부 통신은 절대 가로채지 않는다.
 *  - 화면을 고쳐 올리면 바로 반영되도록, 같은 출처의 GET은 브라우저 HTTP 캐시를
 *    건너뛰고(cache:'reload') 새로 받아 캐시를 갱신한다.
 */
const CACHE = 'cafe-pos-v2';
const ASSETS = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) { return c.addAll(ASSETS.map(function (u) { return new Request(u, { cache: 'reload' }); })); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;                      // 주문 저장 등 POST는 그대로 통과
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;       // Apps Script 등 외부 통신은 그대로

  e.respondWith(
    fetch(req.url, { cache: 'reload', credentials: 'same-origin' }).then(function (res) {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () { });
      }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) {
        return hit || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error());
      });
    })
  );
});
