/* เซิร์ฟเวอร์เกม เนียนปะ?  ไม่ต้องลงอะไรเพิ่ม ใช้ Node 18 ขึ้นไป
   รัน: node server.js   (เปลี่ยนพอร์ต: PORT=8080 node server.js) */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const E = require('./engine.js');
const PORT = +process.env.PORT || 3000;
const FILES = { '/thai.woff2':'thai.woff2', '/theme.css':'theme.css', '/': 'index.html', '/index.html': 'index.html', '/engine.js': 'engine.js', '/qrcode.js': 'qrcode.js', '/sw.js': 'sw.js', '/manifest.webmanifest': 'manifest.webmanifest', '/icon-192.png': 'icon-192.png', '/icon-512.png': 'icon-512.png', '/icon-maskable-512.png': 'icon-maskable-512.png', '/apple-touch-icon.png': 'apple-touch-icon.png', '/favicon.ico': 'icon-192.png' };
const TYPE = { '.woff2':'font/woff2', '.css':'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8', '.png': 'image/png' };
const rooms = new Map();          // รหัสห้อง -> ห้อง
const waiting = new Map();        // รหัสห้อง -> คนที่รออัปเดตอยู่
const seen = new Map();           // โทเคน -> เวลาที่เห็นล่าสุด

const lan = () => {
  let interfaces;
  try { interfaces = os.networkInterfaces(); } catch { return 'localhost'; }
  const all = Object.entries(interfaces).flatMap(([n, a]) => a.filter(x => x.family === 'IPv4' && !x.internal).map(x => [n, x.address]));
  all.sort((a, b) => score(b) - score(a)); return all[0] ? all[0][1] : 'localhost';
};
const score = ([n, ip]) => (/^(192\.168|10\.)/.test(ip) ? 2 : 0) + (/docker|veth|vEthernet|br-|vmnet|virtual|wsl|tailscale/i.test(n) ? -5 : 1);

const json = (res, code, o) => { const b = JSON.stringify(o); res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(b); };
const body = req => new Promise((ok, no) => { let s = ''; req.on('data', d => { s += d; if (s.length > 4096) { no(new Error('ข้อมูลยาวเกินไป')); req.destroy(); } }); req.on('end', () => { try { const o = JSON.parse(s || '{}'); ok(o && typeof o === 'object' ? o : {}); } catch { no(new Error('ข้อมูลไม่ถูกต้อง')); } }); req.on('error', no); });
const who = (code, tok) => { const r = rooms.get(String(code)); const p = r && tok && r.P.find(x => x.tok === tok && !x.gone); return [r, p]; };

/* ส่งของใหม่ให้ทุกคนในห้องที่รออยู่ */
function flush(r) {
  const list = waiting.get(r.code); if (!list) return;
  for (const w of [...list]) if (r.v !== w.v) { list.delete(w); clearTimeout(w.t); json(w.res, 200, E.view(r, w.id)); }
}

const server = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://x');
    if ((req.method === 'GET'||req.method === 'HEAD') && Object.hasOwn(FILES,u.pathname)) {
      const f = path.join(__dirname, FILES[u.pathname]);
      if(!fs.existsSync(f))return json(res,404,{error:'ไม่พบไฟล์'});
      res.writeHead(200, { 'content-type': TYPE[path.extname(f)], 'cache-control': 'no-cache', 'x-nianpa': '1', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' });
      return fs.createReadStream(f).pipe(res);
    }
    if (u.pathname === '/api/ping') return json(res, 200, { ok: true, lan: `http://${lan()}:${PORT}` });
    if (u.pathname === '/api/state') {
      const code = u.searchParams.get('room'), tok = req.headers['x-tok'], [r, p] = who(code, tok);
      if (!p) return json(res, 404, { gone: true });
      seen.set(tok, Date.now()); E.setOn(r, p.id, true); flush(r);
      const v = +u.searchParams.get('v') || 0;
      if (r.v !== v) return json(res, 200, E.view(r, p.id));
      if (!waiting.has(r.code)) waiting.set(r.code, new Set());
      const w = { v, id: p.id, tok, res }, list = waiting.get(r.code); list.add(w);
      w.t = setTimeout(() => { list.delete(w); json(res, 200, E.view(r, p.id)); }, 20000);
      res.on('close', () => { clearTimeout(w.t); list.delete(w); seen.set(tok, Date.now()); });
      return;
    }
    if (req.method === 'POST') {
      const b = await body(req);
      if (u.pathname === '/api/create') {
        if (typeof b.game !== 'string' || !Object.hasOwn(E.GAMES,b.game)) return json(res, 400, { error: 'ไม่มีเกมนี้' });
        if (rooms.size >= 2000) return json(res, 503, { error: 'ห้องเต็มระบบ ลองใหม่อีกครั้ง' });
        let code; do code = String(1000 + Math.floor(Math.random() * 9000)); while (rooms.has(code));
        const r = E.newRoom(code, b.game), p = E.join(r, b.name); rooms.set(code, r); seen.set(p.tok, Date.now());
        return json(res, 200, { code, tok: p.tok });
      }
      if (u.pathname === '/api/join') {
        const r = rooms.get(String(b.code)); if (!r) return json(res, 404, { error: 'ไม่เจอห้องนี้ ดูรหัสอีกที' });
        const p = E.join(r, b.name); seen.set(p.tok, Date.now()); flush(r); return json(res, 200, { code: r.code, tok: p.tok });
      }
      if (u.pathname === '/api/act') {
        const [r, p] = who(b.code, req.headers['x-tok']); if (!p) return json(res, 404, { gone: true });
        seen.set(p.tok, Date.now()); E.act(r, p.id, b.a); flush(r); return json(res, 200, { ok: true });
      }
    }
    json(res, 404, { error: 'ไม่พบหน้านี้' });
  } catch (e) { if (!res.headersSent) json(res, 400, { error: e.message || 'ผิดพลาด' }); }
});

setInterval(() => {
  const now = Date.now();
  for (const r of rooms.values()) {
    const open = new Set([...(waiting.get(r.code) || [])].map(w => w.tok));
    for (const p of r.P) if (!open.has(p.tok) && now - (seen.get(p.tok) || 0) > 12000) E.setOn(r, p.id, false);
    const h = r.P.find(p => p.id === r.host); if (h && !h.on && now - (seen.get(h.tok) || 0) > 45000) E.passHost(r);
    try { E.tick(r, now); flush(r); } catch (e) { console.error('ห้อง', r.code, e); } // ห้องเดียวพัง ห้องอื่นต้องเล่นต่อได้
    if (now - r.touched > 3 * 3600e3) { r.P.forEach(p => seen.delete(p.tok)); rooms.delete(r.code); waiting.delete(r.code); }
  }
}, 500);

/* โฮสต์อย่าง Render ใช้การเชื่อมต่อซ้ำ ถ้าเราปิดเร็วไปจะเจอ 502 เป็นพัก ๆ */
server.keepAliveTimeout = 120000; server.headersTimeout = 125000;
server.listen(PORT, '0.0.0.0', () => console.log(`\n  เนียนปะ? พร้อมเล่นแล้ว\n\n  เปิดในเครื่องนี้      http://localhost:${PORT}\n  มือถือใน Wi-Fi เดียวกัน  http://${lan()}:${PORT}\n\n  เลือกเกม แล้วให้เพื่อนสแกน QR บนจอ\n`));
