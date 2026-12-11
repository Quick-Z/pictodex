/* Pictodex service worker: base-path aware, cache-first data/assets,
   network-first HTML, plus user-downloaded icon sets. */
const VERSION = "pictodex-v2";
const SCOPE = new URL(self.registration.scope).pathname.replace(/\/$/, "");
const RUNTIME = `pictodex-runtime-${VERSION}`;
const OFFLINE = "pictodex-offline-v1";
const at = (path) => `${SCOPE}${path}`;
const PRECACHE = [at("/"), at("/collections"), at("/favicon.svg"), at("/manifest.webmanifest")];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(RUNTIME).then((cache) => cache.addAll(PRECACHE).catch(() => {})),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== RUNTIME && key !== OFFLINE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

async function cacheFirst(request) {
  const offline = await caches.open(OFFLINE);
  const downloaded = await offline.match(request);
  if (downloaded) return downloaded;
  const runtime = await caches.open(RUNTIME);
  const cached = await runtime.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) runtime.put(request, response.clone());
  return response;
}

async function networkFirst(request) {
  const runtime = await caches.open(RUNTIME);
  try {
    const response = await fetch(request);
    if (response.ok) runtime.put(request, response.clone());
    return response;
  } catch {
    const cached = await cacheFirst(request);
    if (cached) return cached;
    const fallback = await caches.match(at("/"));
    if (fallback) return fallback;
    return new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain" } });
  }
}

async function staleWhileRevalidate(request) {
  const runtime = await caches.open(RUNTIME);
  const cached = await runtime.match(request);
  const network = fetch(request)
    .then((response) => {
      if (response.ok) runtime.put(request, response.clone());
      return response;
    })
    .catch(() => null);
  return cached || (await network) || Response.error();
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(`${SCOPE}/`)) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
    return;
  }
  if (
    url.pathname.startsWith(at("/data/")) ||
    url.pathname.startsWith(at("/svg/")) ||
    url.pathname.startsWith(at("/_astro/")) ||
    url.pathname.startsWith(at("/icons/"))
  ) {
    event.respondWith(cacheFirst(request));
    return;
  }
  event.respondWith(staleWhileRevalidate(request));
});
