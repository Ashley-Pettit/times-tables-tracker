/* Opens the tracker with no internet, once it has been opened with it.
   Everything comes from the web first, so updates show straight away. The copies kept here are only used when that fails. */
const STORE = 'ttt-1', HOME = new URL('./', self.location).href;
/* files the page doesn't name with a ?v= stamp */
const ALSO = ['manifest.webmanifest', 'og-image.png', 'icons/icon-192.png', 'icons/icon-512.png', 'vendor/qrcode.js', 'vendor/xlsx.full.min.js',
  'fonts/figtree-latin-400-normal.woff2', 'fonts/figtree-latin-500-normal.woff2', 'fonts/figtree-latin-600-normal.woff2', 'fonts/figtree-latin-700-normal.woff2', 'fonts/gabarito-latin-800-normal.woff2'];
const stamped = (text, base) => [...text.matchAll(/(?:(?:src|href)="|url\()([^"():]+\?v=[^"()]+)/g)].map(m => new URL(m[1], base).href);

/* keep a whole version at once: the page is only swapped over when every file it needs is here */
async function keep(html) {
  const store = await caches.open(STORE), need = stamped(html, HOME);
  const css = need.find(u => u.includes('.css')); if (css) need.push(...stamped(await (await fetch(css)).text(), css));
  const fresh = !(await Promise.all(need.map(u => store.match(u)))).every(Boolean);
  for (const u of [...need, ...ALSO.map(f => new URL(f, HOME).href)]) {
    if (!fresh && await store.match(u)) continue;
    const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error(u); await store.put(u, r);
  }
  await store.put(HOME, new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } }));
  for (const r of await store.keys()) if (r.url.includes('?v=') && !need.includes(r.url)) await store.delete(r);
}
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(fetch(HOME, { cache: 'no-cache' }).then(r => r.text()).then(keep)); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const q = e.request; if (q.method !== 'GET' || !q.url.startsWith(HOME)) return;
  if (q.mode !== 'navigate') { e.respondWith(fetch(q).catch(async err => { const had = await caches.match(q.url); if (had) return had; throw err; })); return; }
  e.respondWith(fetch(q).then(r => {
    if (r.ok && /^(index\.html)?$/.test(new URL(r.url).href.slice(HOME.length).split(/[?#]/)[0])) { const copy = r.clone(); e.waitUntil(copy.text().then(keep).catch(() => {})); }
    return r;
  }).catch(async err => { const had = await caches.match(HOME); if (had) return had; throw err; }));
});
