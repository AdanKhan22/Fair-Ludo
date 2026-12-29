// Opens the page without internet, so one phone is enough to play.
const CACHE = 'fair-ludo-2';
const FILES = ['/', '/app.css', '/app.js', '/board.js', '/game.js', '/fair.js', '/line.js', '/shop.js', '/cam.js', '/memes.js', '/sounds/fah.mp3', '/sounds/vine-boom.mp3', '/sounds/bruh.mp3', '/sounds/windows-xp-error.mp3', '/sounds/yippee.mp3', '/sounds/anime-wow.mp3', '/sounds/price-is-right-fail.mp3', '/three.js', '/favicon.svg', '/fonts/geist.woff2', '/manifest.webmanifest'];
addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => skipWaiting())); });
addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('fair-ludo-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => clients.claim())); });
addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== 'GET' || url.pathname.startsWith('/api/')) return;
  const key = e.request.mode === 'navigate' ? '/' : url.pathname;
  if (!FILES.includes(key)) return;
  e.respondWith((async () => { // newest first, the saved copy when there is no internet
    try { const r = await fetch(e.request); if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(key, copy))); } return r; } catch (x) { const r = await caches.match(key); if (r) return r; throw x; }
  })());
});
