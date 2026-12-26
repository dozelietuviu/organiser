// Offline support: keeps the app files on the phone. Bump VERSION when files change.
const VERSION = 'v205';
const FILES = ['./', 'index.html', 'style.css', 'tasks.js', 'cardfix.js', 'pantry-tidy.js', 'quicklog.js', 'sleep.js', 'beauty.js', 'skinplan.js', 'bodyplan.js', 'laser.js', 'modes.js', 'energy.js', 'catpet.js', 'theme.js', 'goalpush.js', 'pixicons.js', 'train2.js', 'prep.js', 'holiday.js', 'plan27.js', 'tidy.js', 'plants.js', 'laundry.js', 'regulars.js', 'bags.js', 'dinner.js', 'today.js', 'kitchen.js', 'mealcards.js', 'fonts/murecho-latin.woff2', 'fonts/murecho-latin-ext.woff2', 'app.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'data/foods.json', 'data/train.json'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // network first so updates arrive, cache when offline
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
