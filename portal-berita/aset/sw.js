/* Pekerja layanan Media Bahari: situs tetap terbuka tanpa sinyal, dan isinya selalu yang terbaru saat ada sinyal. */
const V = 'mb-__VERSI__', INTI = __INTI__;
const batas = async (n, m) => { const c = await caches.open(n), k = await c.keys(); if (k.length > m) await Promise.all(k.slice(0, k.length - m).map((x) => c.delete(x))); };
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(['/offline', '/en/offline', '/zh/offline', '/es/offline', '/ar/offline', '/hi/offline', ...INTI])).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => ![V, 'mb-isi', 'mb-foto', 'mb-atur'].includes(x)).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
const dulu = async (r, n, m) => { const ada = await caches.match(r); if (ada) return ada; const s = await fetch(r); if (s.ok) { const c = await caches.open(n); await c.put(r, s.clone()); batas(n, m); } return s; };
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  // ruang redaksi dan API tidak pernah disimpan
  if (r.method !== 'GET' || u.origin !== self.location.origin || u.pathname.startsWith('/api/') || /^\/[\w-]{64}/.test(u.pathname)) return;
  if (u.pathname.startsWith('/aset/')) return e.respondWith(dulu(r, V, 40));
  if (u.pathname.startsWith('/media/')) return e.respondWith(dulu(r, 'mb-foto', 160));
  if (r.mode !== 'navigate') return;
  e.respondWith(fetch(r).then((s) => { if (s.ok && !/no-store/.test(s.headers.get('cache-control') || '')) { const c = s.clone(); caches.open('mb-isi').then((k) => k.put(r, c)).then(() => batas('mb-isi', 60)); } return s; }).catch(async () => await caches.match(r) || await caches.match(`${(/^\/(?:en|es|ar|zh|hi)(?=\/|$)/.exec(u.pathname) || [''])[0]}/offline`) || await caches.match('/offline')));
});
/* Notifikasi berita penting: pesannya kosong, judulnya diambil dari situs dalam bahasa yang dipilih pembaca (src/kabar.js). */
self.addEventListener('push', (e) => e.waitUntil((async () => {
  let awal = '', x = null;
  try { awal = await (await (await caches.open('mb-atur')).match('/bahasa-kabar'))?.text() || ''; x = await (await fetch(`${awal}/kabar.json`, { cache: 'no-store' })).json(); } catch { /* sedang tanpa sinyal: judul umum di bawah */ }
  await self.registration.showNotification(x?.t || 'Media Bahari', { body: x?.e || '', icon: '/aset/ikon-192.png', image: x?.i, tag: x?.id || 'mb', lang: awal.slice(1) || 'id', dir: awal === '/ar' ? 'rtl' : 'ltr', data: { u: x?.u || awal || '/' } });
})()));
self.addEventListener('notificationclick', (e) => {
  e.notification.close(); const u = new URL(e.notification.data?.u || '/', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => { const ada = l.find((x) => x.url === u); return ada ? ada.focus() : self.clients.openWindow(u); }));
});
