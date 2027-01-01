// 整個 App 存在手機裡，沒網路也能用。V 由 build.js 依內容產生，內容一變手機就會換新版。
const V = '02c113c56e', FILES = ['./', 'style.css', 'data.js', 'schedule.js', 'app.js', 'title.woff2', 'manifest.webmanifest', 'icons/180.png', 'icons/192.png', 'icons/512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  // 行事曆檔案一定要由網站直接送出，iPhone 才會打開「加入行事曆」
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('.ics')) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(V).then(c => c.match(key, { ignoreSearch: true })).then(hit => hit || fetch(e.request)));
});
// 有人上傳新家電時的通知
self.addEventListener('push', e => { const d = e.data.json(); e.waitUntil(self.registration.showNotification(d.title, { body: d.body, icon: 'icons/192.png' })); });
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(ws => ws[0] ? ws[0].focus() : self.clients.openWindow('./'))); });
