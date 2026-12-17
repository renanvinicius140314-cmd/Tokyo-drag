interface PrecacheEntry {
  url: string;
  revision?: string | null;
}

interface SWExtendableEvent extends Event {
  waitUntil(promise: Promise<unknown>): void;
}

interface SWFetchEvent extends SWExtendableEvent {
  readonly request: Request;
  respondWith(response: Promise<Response> | Response): void;
}

interface SWScope {
  __WB_MANIFEST?: Array<PrecacheEntry | string>;
  location: Location;
  clients: {
    claim(): Promise<void>;
  };
  skipWaiting(): Promise<void>;
  addEventListener(type: 'install' | 'activate', listener: (event: SWExtendableEvent) => void): void;
  addEventListener(type: 'fetch', listener: (event: SWFetchEvent) => void): void;
}

declare global {
  interface Window {
    __WB_MANIFEST?: Array<PrecacheEntry | string>;
  }
}

const sw = self as unknown as SWScope;

const RAW_MANIFEST = self.__WB_MANIFEST ?? [];
const MANIFEST_URLS = Array.from(
  new Set(
    [
      '/',
      '/index.html',
      '/manifest.webmanifest',
      '/icon.svg',
      '/pwa-192x192.png',
      '/pwa-512x512.png',
      '/apple-touch-icon.png',
      ...RAW_MANIFEST.map((entry) => {
        const raw = typeof entry === 'string' ? entry : entry.url;
        return raw.startsWith('/') ? raw : `/${raw}`;
      }),
    ].filter((u) => !u.endsWith('/sw.js')),
  ),
);

const CACHE_SIGNATURE = RAW_MANIFEST.map((entry) =>
  typeof entry === 'string' ? entry : `${entry.url}:${entry.revision ?? ''}`,
)
  .join('|')
  .slice(0, 64);
const CACHE_NAME = `tokyo-street-drag-${CACHE_SIGNATURE ? btoa(CACHE_SIGNATURE).slice(0, 12) : 'v1'}`;

sw.addEventListener('install', (event) => {
  sw.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        MANIFEST_URLS.map(async (url) => {
          try {
            const res = await fetch(url, {credentials: 'same-origin'});
            if (res.ok && !res.redirected && res.type === 'basic') {
              await cache.put(url, res);
            }
          } catch {
            // Skip unreachable URLs during install so SW never fails activation
          }
        }),
      );
    }),
  );
});

sw.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('tokyo-street-drag-') && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => sw.clients.claim()),
  );
});

sw.addEventListener('fetch', (event) => {
  const {request} = event;
  if (request.method !== 'GET') return;

  let url: URL;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (url.origin !== sw.location.origin) return;
  if (url.pathname === '/sw.js') return;

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const networkRes = await fetch(request);
          if (networkRes.ok && !networkRes.redirected && networkRes.type === 'basic') {
            const cache = await caches.open(CACHE_NAME);
            await cache.put('/index.html', networkRes.clone());
          }
          return networkRes;
        } catch {
          const cache = await caches.open(CACHE_NAME);
          const cached =
            (await cache.match('/index.html')) ?? (await cache.match('/'));
          return cached ?? Response.error();
        }
      })(),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) {
        return cached;
      }
      try {
        const networkRes = await fetch(request);
        if (networkRes.ok && !networkRes.redirected && networkRes.type === 'basic') {
          await cache.put(request, networkRes.clone());
        }
        return networkRes;
      } catch {
        return Response.error();
      }
    })(),
  );
});
