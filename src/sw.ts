/// <reference lib="webworker" />
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst, NetworkOnly, StaleWhileRevalidate } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { clientsClaim } from 'workbox-core';

interface PrecacheEntry {
  url: string;
  revision?: string | null;
}

const sw = self as unknown as ServiceWorkerGlobalScope;
// Workbox injectManifest replaces the literal `self.__WB_MANIFEST` expression with the precache list.
const precacheManifest = (self as unknown as { __WB_MANIFEST: Array<PrecacheEntry | string> }).__WB_MANIFEST;

// Precache the app shell, fonts, icons and local food images so the app works offline.
cleanupOutdatedCaches();
precacheAndRoute(precacheManifest);
clientsClaim();

// Hash routes all serve index.html; Workbox resolves this against the SW scope (subpath-safe).
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')));

// Same-origin static assets not covered by precache (e.g. runtime-discovered images).
registerRoute(
  ({ request, url }) => url.origin === sw.location.origin && request.destination === 'image',
  new StaleWhileRevalidate({
    cacheName: 'makanapamy-images',
    plugins: [new ExpirationPlugin({ maxEntries: 80, maxAgeSeconds: 30 * 24 * 60 * 60 })],
  }),
);

// OpenStreetMap tiles: bounded cache so map revisits are faster and lighter on OSM infrastructure.
registerRoute(
  ({ url }) => url.hostname === 'tile.openstreetmap.org',
  new CacheFirst({
    cacheName: 'makanapamy-osm-tiles',
    plugins: [new ExpirationPlugin({ maxEntries: 160, maxAgeSeconds: 7 * 24 * 60 * 60 })],
  }),
);

// Weather, Overpass and Nominatim calls are handled by the app (LocalStorage cache + explicit
// fallbacks), never by the service worker. Keep them strictly network-only so a stale response
// is never silently replayed as live by the SW.
registerRoute(
  ({ url }) =>
    url.hostname === 'api.open-meteo.com' ||
    url.hostname === 'overpass-api.de' ||
    url.hostname === 'nominatim.openstreetmap.org',
  new NetworkOnly(),
);

sw.addEventListener('message', (event: ExtendableMessageEvent) => {
  const data = event.data as { type?: string } | null;
  if (data?.type === 'SKIP_WAITING') {
    void sw.skipWaiting();
  }
});
