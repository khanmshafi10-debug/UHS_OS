/* Service worker: caches UHS OS so it opens offline once installed. */
const CACHE = 'uhsos-v4';
const FILES = [
  './', 'index.html', 'css/os.css', 'icon.svg', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest',
  'js/kernel/core.js', 'js/kernel/memory.js', 'js/kernel/process.js', 'js/kernel/scheduler.js', 'js/kernel/fs.js',
  'js/kernel/pm.js', 'js/kernel/sync.js', 'js/kernel/deadlock.js', 'js/kernel/disk.js', 'js/ui/theme.js', 'js/ui/shell.js',
  'js/apps/taskmgr.js', 'js/apps/schedlab.js', 'js/apps/memlab.js', 'js/apps/files.js', 'js/apps/notes.js',
  'js/apps/terminal.js', 'js/apps/synclab.js', 'js/apps/deadlock.js', 'js/apps/disklab.js', 'js/apps/clock.js',
  'js/apps/store.js', 'js/apps/camera.js', 'js/apps/photos.js', 'js/apps/video.js',
  'js/apps/music.js', 'js/apps/sketch.js', 'js/apps/coil.js', 'js/apps/tictactoe.js', 'js/apps/calendar.js', 'js/apps/settings.js', 'js/apps/calculator.js', 'js/main.js',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// network first (so updates show at once), cache when offline
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
    }
    return res;
  }).catch(() => caches.match(e.request).then(hit => hit || caches.match('index.html'))));
});
