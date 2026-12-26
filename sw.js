// Service worker: lets the app open without internet.
// Strategy "network first": always try the latest files, fall back to
// the saved copy when offline. Requests to Google (sync) are not touched.

// Budgeting shares its web address with Kitchen (tusov-home.github.io), and saved copies belong to the
// address, not to the app. So every name starts with PREFIX, and only names with PREFIX are ever deleted
// (js/main.js, reloadFresh, does the same).
const PREFIX = 'household-budget-';
const CACHE = PREFIX + 'v4';

// Every file the app needs, saved when the service worker installs, so even a
// screen never opened before works offline. A new file in js/ must be added
// here too (tests/lib.test.mjs checks this).
const APP_FILES = [
  './',
  'index.html',
  'css/style.css',
  'js/conflicts.js',
  'js/errors.js',
  'js/ui/savebanner.js',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'js/lib/budget.js',
  'js/lib/conflicts.js',
  'js/lib/merge.js',
  'js/lib/money.js',
  'js/lib/homestatus.js',
  'js/lib/monthlist.js',
  'js/lib/months.js',
  'js/lib/nextstep.js',
  'js/lib/pots.js',
  'js/lib/rentals.js',
  'js/lib/revolut.js',
  'js/lib/swedbank.js',
  'js/lib/tax.js',
  'js/lib/versions.js',
  'js/main.js',
  'js/purchases.js',
  'js/rentals/store.js',
  'js/rentals/sync.js',
  'js/state.js',
  'js/storage.js',
  'js/sync.js',
  'js/ui/bigcosts.js',
  'js/ui/closedown.js',
  'js/ui/conflictbanner.js',
  'js/ui/dom.js',
  'js/ui/form.js',
  'js/ui/keyboard.js',
  'js/ui/haptics.js',
  'js/ui/lockrequest.js',
  'js/ui/month.js',
  'js/ui/monthpicker.js',
  'js/ui/nextbar.js',
  'js/ui/nextfacts.js',
  'js/ui/purchases.js',
  'js/ui/revolut.js',
  'js/ui/rentals/bills.js',
  'js/ui/rentals/common.js',
  'js/ui/rentals/find.js',
  'js/ui/rentals/lines.js',
  'js/ui/rentals/index.js',
  'js/ui/rentals/overview.js',
  'js/ui/rentals/setup.js',
  'js/ui/rentals/sort.js',
  'js/ui/rentals/split.js',
  'js/ui/rentals/year.js',
  'js/ui/settings.js',
  'js/ui/shortcuts.js',
  'js/ui/swipe.js',
  'js/ui/tax.js',
  'js/ui/taxfields.js',
  'js/ui/wallet.js',
  'js/version.js',
];

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  // One by one with no-cache, so a missing file doesn't stop the others
  // and GitHub's 10-minute browser cache doesn't hand us old copies.
  await Promise.all(APP_FILES.map(async (file) => {
    try {
      const res = await fetch(new Request(file, { cache: 'no-cache', credentials: 'same-origin' }));
      if (res.ok) await cache.put(new URL(file, self.location.href).href, res);
    } catch {
      // Offline during install: these files get saved when next fetched.
    }
  }));
  await self.skipWaiting();
})()));

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  // Remove Budgeting's own caches from older versions of this file; leave other apps' alone.
  for (const key of await caches.keys()) {
    if (key.startsWith(PREFIX) && key !== CACHE && key !== SHARED) await caches.delete(key);
  }
  await self.clients.claim();
})()));

// Files shared to the app (Android share sheet → Household Budget) arrive
// here as a POST. We park their text in a separate cache and send the app
// to the Purchases screen, which picks them up and imports them.
// Nothing leaves the phone.
const SHARED = PREFIX + 'shared';

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method === 'POST' && url.origin === self.location.origin && url.pathname.endsWith('/share-target')) {
    e.respondWith(receiveShare(e.request));
    return;
  }
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('version.json')) return; // always ask the network

  e.respondWith((async () => {
    try {
      // cache: 'no-cache' = always ask GitHub whether the file changed.
      // Without it, the browser may reuse its own copy for ~10 minutes
      // and a "Reload" would bring back the old version.
      const fresh = await fetch(new Request(url.href, { cache: 'no-cache', credentials: 'same-origin' }));
      if (!fresh.ok) return fresh;
      const cache = await caches.open(CACHE);
      cache.put(url.href, fresh.clone());
      return withNoCache(fresh);
    } catch {
      const cached = await caches.match(url.href, { ignoreSearch: true });
      return cached ? withNoCache(cached) : Response.error();
    }
  })());
});

// GitHub Pages marks files as fresh for 10 minutes, so Chrome keeps the
// app's code files in memory and reuses them on reload without asking us.
// Handing them over marked "no-cache" makes Chrome ask every time.
function withNoCache(response) {
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'no-cache');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

async function receiveShare(request) {
  const base = new URL('./', self.location.href);
  try {
    const form = await request.formData();
    const texts = [];
    for (const file of form.getAll('statement')) {
      if (file && typeof file.text === 'function') texts.push(await file.text());
    }
    const cache = await caches.open(SHARED);
    await cache.put(new URL('shared-statements', base).href, new Response(JSON.stringify(texts), { headers: { 'Content-Type': 'application/json' } }));
  } catch {
    // Fall through: the app will say that nothing arrived.
  }
  // 303 = "now open this page with a normal GET".
  return Response.redirect(new URL('./?shared=1#buys', base).href, 303);
}
