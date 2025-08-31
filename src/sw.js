const CACHE_NAME = 'pomodoro-v1';
const urlsToCache = [
  '/',
  '/index.html',
  '/assets/bell.mp3',
  '/assets/elec-belling.mp3',
  '/assets/ring.mp3',
  '/assets/tomato.png',
  '/main.js',
  '/style.css'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        cache.addAll(urlsToCache);
      })
  );
});

self.addEventListener('fetch', e => {
  e.respondWith(
    caches.match(e.request).then(r => {
      return r || fetch(e.request);
    })
  );
});