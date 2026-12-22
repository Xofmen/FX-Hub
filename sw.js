/* fx-hist-* — кэш истории курсов, им управляет js/rates.js */
const C = 'fx-v10';
const SHELL = ['./', './index.html', './manifest.json', './css/app.css', './js/theme.js', './js/app.js', './js/core.js', './js/i18n.js',
  './js/rates.js', './js/chart.js', './fonts/onest-latin-wght-normal.woff2', './fonts/onest-cyrillic-wght-normal.woff2',
  './icon-180.png', './icon-192.png', './icon-512.png', ...['us', 'eu', 'ru', 'uz'].map(f => `./flags/${f}.svg`)];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(C).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== C && !k.startsWith('fx-hist')).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

/* Мгновенный запуск из кэша и тихое обновление в фоне. Курсы (/api и чужие домены) сюда не попадают:
   их свежестью и показом «нет сети» управляет приложение. */
self.addEventListener('fetch', e => {
  const rq = e.request, u = new URL(rq.url);
  if (rq.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  const page = rq.mode === 'navigate';
  const cached = caches.open(C).then(c => c.match(page ? './index.html' : rq, { ignoreSearch: true }));
  const flag = u.pathname.includes('/flags/');
  const net = () => fetch(rq).then(async r => {
    if (r.ok) await (await caches.open(C)).put(page ? './index.html' : rq, r.clone());
    return r;
  });
  e.respondWith(cached.then(m => {
    if (m && flag) return m;
    const fresh = net();
    if (!m) return fresh;
    e.waitUntil(fresh.catch(() => {}));
    return m;
  }));
});
