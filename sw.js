/* ใช้ของใหม่จากเซิร์ฟเวอร์ก่อนเสมอ ถ้าเซิร์ฟเวอร์หลับหรือเน็ตหลุดค่อยใช้หน้าที่เก็บไว้
   ไม่แตะ /api เลย ข้อมูลเกมต้องสดเสมอ */
const CACHE = 'nianpa-first-round-7', SHELL = ['/', '/theme.css', '/thai.woff2', '/engine.js', '/qrcode.js', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png'];
const ours = r => r && r.ok && r.headers.get('x-nianpa') === '1'; // หน้า "กำลังตื่น" ของโฮสต์ไม่มีป้ายนี้
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(async u => { const r = await fetch(u, { cache: 'no-cache' }); if (ours(r)) await c.put(u, r); }))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('nianpa-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  const key = e.request.mode === 'navigate' ? '/' : u.pathname;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), old = await c.match(key);
    const net = fetch(e.request).then(async r => { if (ours(r)) { await c.put(key, r.clone()); return r; } return old ? old.clone() : r; });
    if (!old) return net;
    return Promise.race([net.catch(() => old.clone()), new Promise(ok => setTimeout(() => ok(old.clone()), 4000))]);
  })());
});
