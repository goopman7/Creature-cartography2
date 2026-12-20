/* ============================================================================
 * CREATURE CARTOGRAPHY v6.6 — SERVICE WORKER (PWA + PLAY STORE TWA + PUSH)
 * ============================================================================ */
const CACHE_NAME = 'creature-cartography-v6.6.2-shell-1';
const MEDIA_CACHE_NAME = 'creature-cartography-v6.6-media-1';
const MAX_CACHED_MEDIA = 120;

const APP_SHELL = [
  '/',
  '/index.html',
  '/privacy.html',
  '/delete-account.html',
  '/sounds/growl.wav',
  '/sounds/roar.wav',
  '/styles.css',
  '/config.js',
  '/data.js',
  '/app.js',
  '/manifest.json',
  '/icons/favicon-32.png',
  '/icons/apple-touch-icon.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const keep = new Set([CACHE_NAME, MEDIA_CACHE_NAME]);
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

async function trimMediaCache() {
  const cache = await caches.open(MEDIA_CACHE_NAME);
  const keys = await cache.keys();
  if (keys.length > MAX_CACHED_MEDIA) {
    const excess = keys.length - MAX_CACHED_MEDIA;
    await Promise.all(keys.slice(0, excess).map((k) => cache.delete(k)));
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Cache-first for immutable compressed public photos stored in Supabase cc-media bucket
  // (Saves Supabase egress bandwidth when multiple pins are tapped repeatedly)
  if (url.hostname.includes('supabase.co') && url.pathname.includes('/storage/v1/object/public/cc-media/')) {
    event.respondWith(
      caches.open(MEDIA_CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        const res = await fetch(req);
        if (res && res.status === 200) {
          cache.put(req, res.clone()).then(trimMediaCache).catch(() => {});
        }
        return res;
      })
    );
    return;
  }

  // Never intercept Supabase REST/Auth/Realtime API calls or map tiles in shell cache
  if (url.hostname.includes('supabase.co') || url.hostname.includes('cartocdn.com')) {
    return;
  }

  // Network-first for same-origin app shell so Vercel updates apply immediately
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
          }
          return res;
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match('/index.html')))
    );
  }
});

// Background Web Push handler (works with Supabase Edge Functions / Firebase / Play Store TWA)
self.addEventListener('push', (event) => {
  let data = {
    title: 'Creature Cartography Alert',
    body: 'New anomaly activity logged on the global atlas.',
    url: '/?view=map',
    tag: 'cc-alert'
  };
  try {
    if (event.data) {
      const parsed = event.data.json();
      data = { ...data, ...parsed };
    }
  } catch (e) {
    if (event.data) data.body = event.data.text();
  }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: data.tag || 'cc-alert',
      vibrate: [120, 60, 120],
      data: { url: data.url || '/', channelId: 'cc_growl_alerts' }
    })
  );
});

// Focus or open app when user taps a notification
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.focus();
          client.postMessage({ type: 'CC_NOTIFICATION_CLICK', url: targetUrl });
          return;
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
    })
  );
});
