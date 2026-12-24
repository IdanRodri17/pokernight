// PokerNight service worker — offline app shell.
// We deliberately never cache data from the API, or anything about logging in. We also
// never cache navigations (the authed HTML/RSC), so one user's page can't be served to
// another on a shared browser — offline just shows the /offline page. Only
// content-hashed static assets are cached, for fast loads and an offline shell.
const CACHE = "pokernight-shell-v2";
const OFFLINE_URL = "/offline";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.add(OFFLINE_URL))
      .then(() => self.skipWaiting()),
  );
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
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // the API on its own domain
  if (/^\/(backend|api)\//.test(url.pathname)) return; // the API on ours, and logging in

  // Navigations: network-first, fall back to the offline page. Never cached.
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match(OFFLINE_URL)));
    return;
  }

  // Cache only content-hashed static assets — safe (not user-specific) and the
  // bulk of the bundle. Everything else (RSC payloads, etc.) goes to network.
  const isStatic =
    url.pathname.startsWith("/_next/static/") ||
    /\.(png|svg|ico|webmanifest|woff2?)$/.test(url.pathname);
  if (!isStatic) return;

  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => cached);
      return cached || network;
    }),
  );
});
