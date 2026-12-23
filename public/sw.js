/*
 * Katalog's service worker (IDEA-WP-22-4). GATE: IDEA-WP-22-4
 *
 * Kept small on purpose:
 * - pages: network first, so prices are always today's; the last copy of a page
 *   is shown when the network is gone, then a plain offline page.
 * - /_next/static: cache first (file names change with every build).
 * - product photos (/media) and icons: shown from cache, refreshed in the background.
 * Nothing that is not a GET is touched, so server actions always reach the server.
 */
const VERSION = "katalog-v2";
const PAGES = `${VERSION}-pages`;
const ASSETS = `${VERSION}-assets`;
const MEDIA = `${VERSION}-media`;
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(ASSETS) // not PAGES, which logging out empties (components/seller/top-bar.tsx)
      .then((cache) => cache.addAll([OFFLINE_URL, "/icon.svg"]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - max))) await cache.delete(key);
}

async function networkFirst(request) {
  const cache = await caches.open(PAGES);
  try {
    const response = await fetch(request);
    if (response.ok && response.type === "basic") {
      cache.put(request, response.clone()).then(() => trim(PAGES, 40));
    }
    return response;
  } catch {
    return (await cache.match(request)) ?? (await caches.match(OFFLINE_URL)) ?? Response.error();
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

async function staleWhileRevalidate(request, cacheName, max) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  const fresh = fetch(request)
    .then((response) => {
      // a photo that was taken down: gone for customers, never kept for its seller or the admin
      if (response.status === 404 || response.headers.get("Cache-Control")?.includes("no-store")) cache.delete(request);
      else if (response.ok) cache.put(request, response.clone()).then(() => trim(cacheName, max));
      return response;
    })
    .catch(() => hit);
  return hit ?? fresh;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Admin pages are never kept on the device. GATE: IDEA-WP-22-18
  if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) return;
  // React Server Component requests carry their own retry (experimental.useOffline).
  if (request.headers.get("RSC") || url.searchParams.has("_rsc")) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
  } else if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request, ASSETS));
  } else if (url.pathname.startsWith("/media/") || url.pathname.startsWith("/sample-photo/") || url.pathname.includes("icon")) {
    event.respondWith(staleWhileRevalidate(request, MEDIA, 200));
  }
});
