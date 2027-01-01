// 先給手機裡存的版本（沒網路也能用），同時在背景抓新版，下次打開就是新的。
const C = 'kadian', FILES = ['./', 'style.css', 'data.js', 'app.js', 'title.woff2', 'manifest.webmanifest', 'icons/180.png', 'icons/192.png', 'icons/512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
// 改版時改這個日期，已經打開的畫面會自動換成新版
// 2027-01-01b
self.addEventListener('activate', e => e.waitUntil(self.clients.matchAll().then(old => Promise.all(old.map(c => c.navigate(c.url).catch(() => {})))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  // 行事曆檔案一定要由網站直接送出，iPhone 才會打開「加入行事曆」
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('.ics')) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(C).then(async c => {
    const hit = await c.match(key, { ignoreSearch: true });
    const net = fetch(e.request.url, { cache: 'no-cache' }).then(async r => { if (r.ok) await c.put(key, r.clone()); return r; });
    if (!hit) return net;
    e.waitUntil(net.catch(() => {}));
    return hit;
  }));
});
