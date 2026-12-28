// Keeps the whole game on the phone, so it opens and can be played alone without internet. The build (vite.config.js) fills in the two lines below.
// A box holds one complete version and is never changed afterwards, so pages, pictures and voice always belong together.
const BOX = '__BOX__', FILES = ['__FILES__'], MAIN = '__MAIN__', HOME = new URL('./', location).href;

self.addEventListener('install', e => e.waitUntil((async () => {
  const box = await caches.open(BOX);
  // What is already on the phone (half a download, or the same file from the version before) is not fetched again.
  await Promise.all(FILES.map(async f => {
    if (await box.match(f)) return; const page = f === './', r = (!page && await caches.match(f)) || await fetch(f, page ? { cache: 'reload' } : {}); if (!r.ok) throw new Error(f);
    if (page && !(await r.clone().text()).includes(MAIN)) throw new Error('the page is not from this version yet'); await box.put(f, r);
  }));
  await self.skipWaiting();
})()));
// Other games live on the same address with their own boxes: only this game's old ones go.
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('daane-') && k !== BOX) await caches.delete(k); await self.clients.claim(); })()));

const kept = u => caches.open(BOX).then(b => b.match(u, { ignoreVary: true }));
/** Newest page first (asked from the server, not from the browser's own 10-minute copy), so that phones in one room have the same version. No internet, or none that answers: the kept one. */
async function page(req) {
  const net = fetch(req.url, { cache: 'no-cache' }); net.catch(() => {}); try { const r = await Promise.race([net, new Promise((_, no) => setTimeout(no, 4000))]); if (r.ok) return r; } catch { /* no internet */ }
  return (await kept(HOME)) || net;
}
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (r.mode === 'navigate') { if (u.href.split(/[?#]/)[0].replace(/index\.html$/, '') === HOME) e.respondWith(page(r)); } else e.respondWith(kept(u.href).then(x => x || fetch(r)));
});
