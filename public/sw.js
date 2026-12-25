// Only the public demo shell. Never intercept OAuth, API requests, private photos or writes.
const CACHE = "borb-public-v1";
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll([
        "/demo",
        "/icon-180.png",
        "/icon-192.png",
        "/icon-512.png",
        "/manifest.webmanifest",
        "/demo.webmanifest",
      ]);
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("borb-public-") && key !== CACHE)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const req = event.request,
    url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  if (
    req.mode === "navigate" &&
    ["/", "/demo", "/league", "/league/"].includes(url.pathname)
  )
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        try {
          const res = await fetch(req);
          if (
            res.ok &&
            !res.redirected &&
            url.pathname === "/demo" &&
            !url.search
          )
            await cache.put("/demo", res.clone());
          return res;
        } catch {
          return (await cache.match("/demo")) || Response.error();
        }
      })(),
    );
  else if (
    /^\/(icon-(180|192|512)\.png|(manifest|demo)\.webmanifest)$/.test(
      url.pathname,
    )
  )
    event.respondWith(fetch(req).catch(() => caches.match(req)));
});
