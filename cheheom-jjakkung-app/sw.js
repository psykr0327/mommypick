/* 체험짝꿍 서비스 워커 — 앱 셸 오프라인 캐시 */
const VERSION = "cjj-v1.0.3";
const SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./manifest.json",
  "./icons/icon-96.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
  "./icons/favicon-32.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);
      await Promise.allSettled(SHELL.map(url => cache.add(new Request(url, { cache: "reload" }))));
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // 외부 주소는 그대로

  // 페이지 이동 · 스타일 · 스크립트: 네트워크 우선(업데이트가 바로 반영), 실패 시 캐시
  const dest = req.destination;
  if (req.mode === "navigate" || dest === "style" || dest === "script" || dest === "document") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(VERSION);
        try {
          const fresh = await fetch(req);
          if (fresh && fresh.status === 200) {
            if (req.mode === "navigate") cache.put("./index.html", fresh.clone());
            else cache.put(req, fresh.clone());
          }
          return fresh;
        } catch (e) {
          return (await cache.match(req, { ignoreSearch: true })) ||
            (await cache.match("./index.html")) ||
            (await cache.match("./")) ||
            Response.error();
        }
      })()
    );
    return;
  }

  // 이미지 등 정적 자원: 캐시 우선 + 뒤에서 갱신
  event.respondWith(
    (async () => {
      const cache = await caches.open(VERSION);
      const cached = await cache.match(req, { ignoreSearch: true });
      const network = fetch(req)
        .then(res => {
          if (res && res.status === 200 && res.type === "basic") cache.put(req, res.clone());
          return res;
        })
        .catch(() => null);
      return cached || (await network) || Response.error();
    })()
  );
});
