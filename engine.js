/* กติกาทั้ง 4 เกม ใช้ร่วมกันทั้งเซิร์ฟเวอร์และโหมดลองกดกับบอท
   สำคัญ: ความลับอยู่ใน room เท่านั้น แต่ละคนได้เห็นเฉพาะที่ view() ส่งให้ */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.Nianpa = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const GAMES = {
    wolf: { n: 'หมาป่า', min: 6, steps: ['ดูบท', 'กลางคืน', 'คุยกัน', 'โหวต'] },
    spy: { n: 'สายลับ', min: 4, steps: ['ดูบท', 'ถามตอบ', 'คุยกัน', 'โหวต'] },
    word: { n: 'คนรู้คำ', min: 4, steps: ['ดูบท', 'ถามหาคำ', 'โหวต'] },
    duck: { n: 'ใครเนียน', min: 4, steps: ['ดูคำ', 'ใบ้คำ', 'คุยกัน', 'โหวต'] },
  };
  const MAX = 20;
  const ROUNDS = { duck: 2, spy: 2 }; // พูดคนละกี่รอบ
  const TIMES = [2, 3, 4, 5, 7, 10]; // เวลาถามของเกมคนรู้คำ (นาที) ให้หัวห้องเลือก

  /* ---------- คลังโจทย์ เพิ่มหรือแก้ได้เลย ---------- */
  const PAIRS = 'หมูกระทะ/ชาบู|ชานมไข่มุก/กาแฟเย็น|ส้มตำ/ยำวุ้นเส้น|ข้าวมันไก่/ข้าวขาหมู|ผัดไทย/ผัดซีอิ๊ว|ทะเล/น้ำตก|รถไฟฟ้า/รถเมล์|มอเตอร์ไซค์/จักรยาน|หมา/แมว|วันเกิด/วันปีใหม่|งานแต่ง/งานบวช|คาราโอเกะ/คอนเสิร์ต|โรงหนัง/โรงละคร|ฟุตบอล/บาสเกตบอล|แบดมินตัน/ปิงปอง|หมอนข้าง/ตุ๊กตา|แชมพู/สบู่|แปรงสีฟัน/หวี|ร่ม/เสื้อกันฝน|ทุเรียน/ขนุน|แตงโม/มะพร้าว|กล้วย/มะม่วง|ไอติม/น้ำแข็งไส|โดนัท/เค้ก|พิซซ่า/แฮมเบอร์เกอร์|ร้านสะดวกซื้อ/ตลาดนัด|ครู/โค้ช|หมอ/พยาบาล|ตำรวจ/ทหาร|แฟนเก่า/เพื่อนสนิท|หัวหน้า/แม่|ลอตเตอรี่/บิงโก|ผี/ซอมบี้|ยุง/แมลงสาบ|จิ้งจก/ตุ๊กแก|ช้าง/ฮิปโป|สงกรานต์/ลอยกระทง|รองเท้าแตะ/รองเท้าผ้าใบ|กางเกงยีนส์/กางเกงวอร์ม|แว่นตา/หมวก|นาฬิกาข้อมือ/แหวน|พัดลม/แอร์|ตู้เย็น/กระติกน้ำแข็ง|ไมโครเวฟ/หม้อทอดไร้น้ำมัน|บะหมี่กึ่งสำเร็จรูป/โจ๊ก|เซลฟี่/รูปติดบัตร|นวดไทย/ตัดผม|ฟิตเนส/โยคะ|แคมป์ปิ้ง/ปิกนิก|เครื่องบิน/เรือสำราญ'.split('|').map(s => s.split('/'));
  const PLACES = 'วัด|โรงพยาบาล|สนามบิน|โรงหนัง|ร้านหมูกระทะ|ตลาดนัด|ชายหาด|สวนสัตว์|ร้านตัดผม|ฟิตเนส|โรงเรียน|สถานีตำรวจ|ร้านคาราโอเกะ|งานแต่งงาน|สวนสนุก|ห้องสมุด|ร้านซักผ้า|ปั๊มน้ำมัน|โรงแรม|รถไฟฟ้า|ร้านสะดวกซื้อ|ธนาคาร|คลินิกหมอฟัน|สระว่ายน้ำ|งานวัด|ห้องประชุม|โรงงาน|ลานแคมป์ปิ้ง|ร้านกาแฟ|คอนเสิร์ต|เรือด่วน|สนามฟุตบอล'.split('|');
  const WORDS = [['ของกิน', 'ข้าวเหนียวมะม่วง|ต้มยำกุ้ง|ไข่เจียว|ลูกชิ้นปิ้ง|ปาท่องโก๋|ขนมครก|ไก่ทอด|แกงเขียวหวาน|ป๊อปคอร์น|ซูชิ|มันฝรั่งทอด|บัวลอย'], ['สัตว์', 'ยีราฟ|เพนกวิน|จระเข้|ปลาหมึก|ค้างคาว|หอยทาก|จิงโจ้|ปลาทอง|นกฮูก|เต่า|กิ้งก่า|ผีเสื้อ'], ['ของใช้', 'กรรไกร|ไม้กวาด|หมอน|กระจก|ไฟฉาย|รีโมต|ที่ชาร์จโทรศัพท์|กระเป๋าเดินทาง|ไดร์เป่าผม|บันได|เตารีด|กุญแจ'], ['อาชีพ', 'นักบิน|เชฟ|นักดับเพลิง|ช่างตัดผม|ไรเดอร์ส่งอาหาร|นักมายากล|ชาวนา|ช่างภาพ|นักร้อง'], ['สถานที่', 'น้ำตก|ดวงจันทร์|ภูเขาไฟ|ลิฟต์|ห้องน้ำ|เกาะร้าง|ดาดฟ้า']].flatMap(([c, w]) => w.split('|').map(x => [c, x]));
  const MISSIONS = 'พูดคำว่า “จริง ๆ นะ”|หัวเราะก่อนตอบ|พูดชื่อของกิน 1 อย่าง|ทำหน้าครุ่นคิด 3 วินาทีก่อนตอบ|พูดถึงอากาศ|พูดชื่อเพื่อนในวง 1 คน|ตอบแล้วถอนหายใจ|พูดตัวเลข 1 ตัว|ตอบด้วยเสียงกระซิบ|พูดคำว่า “เมื่อก่อน”|ชมคนที่ถาม|พูดชื่อสี 1 สี|เกาหัวตอนตอบ|พูดถึงแม่|จบประโยคด้วย “ใช่ไหมล่ะ”'.split('|');

  const rnd = n => Math.floor(Math.random() * n);
  const shuf = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const rid = n => Array.from({ length: n }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[rnd(31)]).join('');
  const draw = (r, k, list) => { if (!r.deck[k] || !r.deck[k].length) r.deck[k] = shuf([...list.keys()]); return list[r.deck[k].pop()]; };
  const P = (r, id) => r.P.find(p => p.id === id);
  const bump = r => { r.v++; r.touched = Date.now(); };

  function newRoom(code, game) { return { code, game, ph: 'lobby', v: 1, P: [], host: null, deck: {}, end: 0, turnUp: {}, kingOn: true, askMin: 4, kings: {}, done: {}, g: null, touched: Date.now() }; }
  function join(r, name, tok) {
    if (r.P.length >= MAX) throw new Error('ห้องเต็มแล้ว (20 คน)');
    let base = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 12); if (!base) throw new Error('ใส่ชื่อเล่นก่อนนะ');
    let n = base, i = 2; while (r.P.some(p => p.n === n)) n = base + ' ' + i++;
    let c = 0; while (r.P.some(p => p.c === c)) c++; // ตัวการ์ตูนประจำตัว
    const p = { c, id: rid(6), tok: tok || rid(24), n, score: 0, on: true, in: false, gone: false };
    r.P.push(p); if (!P(r, r.host)) r.host = p.id; bump(r); return p;
  }
  function passHost(r) { const h = P(r, r.host); if (h && h.on && !h.gone) return; const q = r.P.find(p => p.on && !p.gone); if (q && q.id !== r.host) { r.host = q.id; bump(r); } }
  function setOn(r, id, on) { const p = P(r, id); if (p && p.on !== on) { p.on = on; bump(r); } }

  function phase(r, ph, sec) { r.ph = ph; r.end = sec ? Date.now() + sec * 1000 : 0; r.dur = sec || 0; r.done = {}; r.turnNo = (r.turnNo || 0) + 1; bump(r); }
  const live = r => r.g.ids.filter(id => !r.g.dead.includes(id));
  const isIn = (r, id) => r.g && r.g.ids.includes(id);

  function start(r) {
    r.P = r.P.filter(p => !p.gone);
    const ps = r.P.filter(p => p.on), n = ps.length, G = GAMES[r.game];
    if (n < G.min) throw new Error(`เกมนี้ต้องมีอย่างน้อย ${G.min} คน`);
    r.P.forEach(p => p.in = ps.includes(p));
    const ids = shuf(ps.map(p => p.id)), g = r.g = { ids, role: {}, dead: [], votes: {}, i: 0, rounds: ROUNDS[r.game] || 1, re: false };
    const rest = shuf([...ids]), give = (role, k) => { for (let i = 0; i < k; i++) g.role[rest.pop()] = role; };
    if (r.game === 'duck') { const d = draw(r, 'duck', PAIRS); g.w = rnd(2) ? d : [d[1], d[0]]; give('odd', n <= 6 ? 1 : n <= 12 ? 2 : 3); give('main', rest.length); }
    if (r.game === 'spy') { g.place = draw(r, 'spy', PLACES); g.list = shuf([g.place, ...shuf(PLACES.filter(x => x !== g.place)).slice(0, 15)]); g.mis = {}; const m = shuf([...MISSIONS]); ids.forEach((id, i) => g.mis[id] = [m[i % m.length], m[(i + 7) % m.length]]); give('spy', 1); give('local', rest.length); }
    if (r.game === 'word') {
      [g.cat, g.word] = draw(r, 'word', WORDS);
      rest.sort((a, b) => (r.turnUp[b] || 0) - (r.turnUp[a] || 0)); g.ans = rest[rest.length - 1]; r.turnUp[g.ans] = (r.turnUp[g.ans] || 0) + 1; give('ans', 1); shuf(rest);
      give('lead', n <= 8 ? 1 : 2); give('guess', rest.length);
    }
    if (r.game === 'wolf') { give('wolf', n <= 6 ? 1 : n <= 10 ? 2 : n <= 14 ? 3 : 4); give('doc', 1); give('seer', 1); give('vil', rest.length); g.day = 0; g.saw = []; }
    phase(r, 'reveal');
  }

  /* ใครบ้างที่ต้องกดในช่วงนี้ */
  function need(r) {
    const g = r.g; if (!g) return [];
    const a = { reveal: () => g.ids, turn: () => [g.ids[g.i % g.ids.length]], talk: () => live(r), vote: () => live(r), night: () => live(r), ask: () => [g.ans], guess: () => g.ids.filter(i => g.role[i] === 'spy'), king: () => [g.king] }[r.ph];
    return a ? a().filter(id => !P(r, id) ? false : !P(r, id).gone) : [];
  }
  function check(r) { const n = need(r), d = n.filter(i => r.done[i]).length; if (r.ph === 'talk' ? d > n.length / 2 || !n.length : d >= n.length) next(r); }
  function next(r) {
    const g = r.g;
    switch (r.ph) {
      case 'reveal': return r.game === 'wolf' ? night(r) : r.game === 'word' ? phase(r, 'ask', r.askMin * 60) : phase(r, 'turn');
      case 'turn': if (++g.i >= g.ids.length * g.rounds) return phase(r, 'talk', r.game === 'spy' ? 180 : 120); if (P(r, g.ids[g.i % g.ids.length]).gone) return next(r); return phase(r, 'turn');
      case 'talk': g.re = false; return vote(r, live(r));
      case 'vote': return tally(r);
      case 'ask': return finish(r, [], 'none');
      case 'guess': return finish(r, g.ids.filter(i => g.role[i] !== 'spy'), 'town');
      case 'night': return dawn(r);
      case 'dayend': return night(r);
      case 'king': return phase(r, 'result');
    }
  }
  function vote(r, cand) { r.g.cand = cand.filter(i => i !== r.g.ans); r.g.votes = {}; phase(r, 'vote', 90); }
  function tally(r) {
    const g = r.g, c = {}; Object.values(g.votes).forEach(t => c[t] = (c[t] || 0) + 1);
    const top = Math.max(0, ...Object.values(c)), win = Object.keys(c).filter(k => c[k] === top);
    if (win.length !== 1) { if (!g.re) { g.re = true; return vote(r, win.length ? win : g.cand); } return out(r, null); }
    out(r, win[0]);
  }
  function out(r, id) {
    const g = r.g, by = f => g.ids.filter(i => f(g.role[i])); g.out = id; const role = g.role[id];
    if (r.game === 'duck') return role === 'odd' ? finish(r, by(x => x === 'main'), 'town') : finish(r, by(x => x === 'odd'), 'bad');
    if (r.game === 'word') return role === 'lead' ? finish(r, by(x => x !== 'lead'), 'town') : finish(r, by(x => x === 'lead'), 'bad');
    if (r.game === 'spy') return role === 'spy' ? phase(r, 'guess', 45) : finish(r, by(x => x === 'spy'), 'bad');
    if (id) g.dead.push(id); if (!over(r)) phase(r, 'dayend', 8);
  }
  function over(r) {
    const g = r.g, L = live(r), w = L.filter(i => g.role[i] === 'wolf').length;
    if (!w) { finish(r, g.ids.filter(i => g.role[i] !== 'wolf'), 'town'); return true; }
    if (w >= L.length - w) { finish(r, g.ids.filter(i => g.role[i] === 'wolf'), 'bad'); return true; }
    return false;
  }
  function night(r) { const g = r.g; g.day++; g.pick = {}; g.look = null; g.save = null; phase(r, 'night', 90); }
  function dawn(r) {
    const g = r.g, c = {}; live(r).filter(i => g.role[i] === 'wolf' && r.done[i] && g.pick[i]).forEach(i => c[g.pick[i]] = (c[g.pick[i]] || 0) + 1);
    const top = Math.max(0, ...Object.values(c)), t = shuf(Object.keys(c).filter(k => c[k] === top))[0];
    g.last = g.save; g.bit = t && t !== g.save ? t : null; if (g.bit) g.dead.push(g.bit);
    if (!over(r)) phase(r, 'talk', 180);
  }
  function finish(r, ids, side) { r.g.win = ids; r.g.side = side; ids.forEach(i => { const p = P(r, i); if (p) p.score++; }); phase(r, 'result'); }

  /* พระราชา: สุ่มจากคนที่ชนะตานี้ ใครเป็นมาน้อยสุดได้ก่อน จะได้ไม่ซ้ำคนเดิม */
  const heirs = r => r.kingOn && r.g && !r.g.king ? r.g.win.filter(i => P(r, i) && !P(r, i).gone) : [];
  function crown(r) {
    const h = heirs(r); if (!h.length) return;
    const c = h.length > 1 ? h.filter(i => i !== r.lastKing) : h; // ไม่ให้คนเดิมสองตาติด
    const low = Math.min(...c.map(i => r.kings[i] || 0)), k = shuf(c.filter(i => (r.kings[i] || 0) === low))[0];
    r.kings[k] = (r.kings[k] || 0) + 1; r.g.pool = h; r.g.king = r.lastKing = k; phase(r, 'king');
  }

  function act(r, id, a) {
    const p = P(r, id), g = r.g, host = id === r.host; if (!p || !a) return;
    const must = need(r).includes(id) && !r.done[id], done = () => { r.done[id] = 1; bump(r); check(r); };
    switch (a.t) {
      case 'game': if (host && (r.ph === 'lobby' || r.ph === 'result') && GAMES[a.v]) { r.game = a.v; r.ph = 'lobby'; r.g = null; bump(r); } return;
      case 'start': if (host && (r.ph === 'lobby' || r.ph === 'result')) start(r); return;
      case 'king': if (host && r.ph === 'result') crown(r); return;
      case 'time': if (host && TIMES.includes(a.v)) { r.askMin = a.v; bump(r); } return; // มีผลตาถัดไป
      case 'kingOn': if (host) { r.kingOn = !r.kingOn; bump(r); } return;
      case 'lobby': if (host) { r.ph = 'lobby'; r.g = null; r.end = 0; bump(r); } return;
      case 'kick': if (host && a.v !== id && r.ph === 'lobby') { r.P = r.P.filter(x => x.id !== a.v); bump(r); } return;
      case 'force': if (host && g && r.ph !== 'result' && a.n === r.turnNo) next(r); return;
      case 'leave': p.gone = true; p.on = false; if (!g || r.ph === 'lobby' || r.ph === 'result' || !isIn(r, id)) r.P = r.P.filter(x => x !== p); bump(r); passHost(r); if (g && r.ph !== 'result' && r.ph !== 'lobby') { if (!r.P.some(x => x.in && !x.gone)) { r.ph = 'lobby'; r.g = null; } else check(r); } return;
    }
    if (!must || a.n !== r.turnNo) return; // กันกดซ้ำหรือกดค้างจากหน้าก่อน
    if (a.t === 'ok' && ['reveal', 'turn', 'talk', 'king'].includes(r.ph)) return done();
    if (a.t === 'vote' && r.ph === 'vote' && g.cand.includes(a.v) && a.v !== id) { g.votes[id] = a.v; return done(); }
    if (r.ph === 'ask') { if (a.t === 'solved') { g.re = false; g.solved = true; return vote(r, live(r)); } if (a.t === 'giveup') return finish(r, [], 'none'); }
    if (r.ph === 'guess' && a.t === 'guess' && g.list.includes(a.v)) { g.said = a.v; return a.v === g.place ? finish(r, [id], 'bad') : next(r); }
    if (r.ph === 'night') {
      const role = g.role[id], L = live(r);
      if (role === 'vil' && a.t === 'ok') return done();
      if (role === 'wolf' && L.includes(a.v) && g.role[a.v] !== 'wolf') { g.pick[id] = a.v; if (a.t === 'bite') return done(); if (a.t === 'aim') return bump(r); }
      if (role === 'doc' && a.t === 'save' && L.includes(a.v) && a.v !== g.last) { g.save = a.v; return done(); }
      if (role === 'seer') { if (a.t === 'look' && !g.look && L.includes(a.v) && a.v !== id) { g.look = { id: a.v, wolf: g.role[a.v] === 'wolf' }; g.saw.push(g.look); return bump(r); } if (a.t === 'ok' && g.look) return done(); }
    }
  }
  function tick(r, now) {
    if (r.ph === 'ask' && r.end) { const t = 1 - (r.end - now) / 1000 / r.dur, h = (t >= .25) + (t >= .5); if (h !== (r.g.hl || 0)) { r.g.hl = h; bump(r); } }
    if (r.end && now >= r.end) { r.end = 0; if (r.ph === 'talk' || r.ph === 'vote' || r.ph === 'ask' || r.ph === 'guess' || r.ph === 'night' || r.ph === 'dayend') next(r); } }

  const ROLE = { wolf: 'หมาป่า', doc: 'หมอ', seer: 'นักพยากรณ์', vil: 'ชาวบ้าน' };
  function secret(r, id) {
    const g = r.g, k = g.role[id], nm = i => P(r, i) ? P(r, i).n : '?'; if (!k) return null;
    if (r.game === 'duck') return { h: 'คำของคุณ', b: g.w[k === 'odd' ? 1 : 0], s: 'คนอื่นอาจได้คำไม่เหมือนคุณ ใบ้กลาง ๆ ไว้ก่อน' };
    if (r.game === 'spy') return k === 'spy' ? { h: 'คุณคือ', b: 'สายลับ', s: 'คุณไม่รู้สถานที่ ฟังเพื่อนแล้วตอบให้เนียน', list: g.list, lh: 'สถานที่ที่เป็นไปได้', m: g.mis[id][Math.min(Math.floor(g.i / g.ids.length), 1)] } : { h: 'ทุกคนอยู่ที่', b: g.place, s: 'ห้ามพูดชื่อนี้ มีสายลับ 1 คนที่ไม่รู้', m: g.mis[id][Math.min(Math.floor(g.i / g.ids.length), 1)] };
    if (r.game === 'word') return k === 'ans' ? { h: 'คุณคือคนตอบ คำลับคือ', b: g.word, s: 'ตอบได้แค่ ใช่ / ไม่ใช่ / ไม่แน่ใจ' } : k === 'lead' ? { h: 'คุณคือมือชง คำลับคือ', b: g.word, s: 'ถามนำให้เพื่อนเดาถูก แต่อย่าให้จับได้ว่าคุณรู้' } : { h: 'คุณคือ', b: 'นักทาย', s: 'ช่วยกันถามจนเดาคำลับได้ แล้วจับมือชงที่แอบรู้คำ' };
    const S = { wolf: 'กลางคืนเลือกเหยื่อ กลางวันทำตัวเป็นชาวบ้าน', doc: 'กลางคืนเลือกช่วยได้ 1 คน', seer: 'กลางคืนส่องได้ 1 คนว่าเป็นหมาป่าไหม', vil: 'กลางคืนแค่กดเข้านอน กลางวันช่วยจับหมาป่า' }[k];
    const o = { h: 'คุณคือ', b: ROLE[k], s: S, k };
    if (k === 'wolf') { o.lh = 'ฝูงของคุณ'; o.list = g.ids.filter(i => g.role[i] === 'wolf' && i !== id).map(nm); if (!o.list.length) o.list = ['คุณตัวเดียว']; }
    if (k === 'seer' && g.saw.length) { o.lh = 'ที่ส่องไปแล้ว'; o.list = g.saw.map(x => nm(x.id) + (x.wolf ? ' เป็นหมาป่า' : ' ไม่ใช่หมาป่า')); }
    return o;
  }

  function view(r, id) {
    const me = P(r, id); if (!me) return { v: r.v, kicked: true };
    const g = r.g, nd = need(r), inn = isIn(r, id), pub = i => ({ id: i, n: P(r, i) ? P(r, i).n : '?', c: P(r, i) ? P(r, i).c : 0 });
    const o = { v: r.v, code: r.code, game: r.game, ph: r.ph, no: r.turnNo || 0, left: r.end ? Math.max(0, r.end - Date.now()) : null, min: GAMES[r.game].min,
      me: { id, n: me.n, c: me.c, host: id === r.host, in: inn, dead: !!g && g.dead.includes(id), score: me.score }, host: P(r, r.host) ? P(r, r.host).n : '',
      P: r.P.filter(p => !p.gone).map(p => ({ id: p.id, n: p.n, c: p.c, s: p.score, on: p.on, h: p.id === r.host, dead: !!g && g.dead.includes(p.id) })), todo: null };
    o.kingOn = r.kingOn; o.askMin = r.askMin; o.times = TIMES;
    if (!g) return o;
    if (g.king) o.king = pub(g.king);
    if (r.ph === 'king') o.pool = g.pool.map(pub);
    if (r.ph === 'result') o.heirs = heirs(r).length;
    o.nd = nd.length; o.dn = nd.filter(i => r.done[i]).length;
    if (r.ph !== 'night') o.wait = nd.filter(i => !r.done[i]).map(pub);
    if (inn && r.ph !== 'result' && r.ph !== 'king') o.mine = secret(r, id);
    const must = nd.includes(id) && !r.done[id];
    if (r.ph === 'turn') {
      const a = g.ids, L = a.length, i = g.i % L, rd = Math.floor(g.i / L) + 1, here = x => P(r, x) && !P(r, x).gone;
      let x = g.i + 1; while (x < L * g.rounds && !here(a[x % L])) x++;
      o.cur = pub(a[i]); o.nx = x < L * g.rounds ? pub(a[x % L]) : null; o.rd = [rd, g.rounds]; o.pos = [i + 1, L];
      if (r.game === 'spy') { let t = i + rd; while (t < i + 2 * L && (t % L === i || !here(a[t % L]))) t++; o.to = pub(a[t % L]); } // รอบ 2 ได้ถามคนใหม่
    }
    if (r.ph === 'ask') { const t = 1 - o.left / 1000 / r.dur; o.ans = pub(g.ans); o.hint = [t >= .25 ? g.cat : null, t >= .5 ? g.word[0] : null]; }
    if (r.ph === 'talk' && r.game === 'wolf') { o.bit = g.bit ? pub(g.bit) : null; o.day = g.day; }
    if (r.ph === 'vote') { o.cand = g.cand.filter(i => i !== id).map(pub); o.re = g.re; }
    if (r.ph === 'dayend') { o.out = g.out ? pub(g.out) : null; o.outWolf = g.role[g.out] === 'wolf'; }
    if (r.ph === 'guess') o.spy = pub(g.out);
    if (r.ph === 'night') o.day = g.day;
    if (must) {
      o.todo = r.ph;
      if (r.ph === 'guess') o.list = g.list;
      if (r.ph === 'night') {
        const k = g.role[id], L = live(r); o.todo = 'night-' + k;
        if (k === 'wolf') { o.cand = L.filter(i => g.role[i] !== 'wolf').map(i => ({ ...pub(i), by: L.filter(w => w !== id && g.pick[w] === i).map(w => pub(w).n + (r.done[w] ? ' ✓' : '')) })); o.aim = g.pick[id] || null; }
        if (k === 'doc') o.cand = L.filter(i => i !== g.last).map(pub);
        if (k === 'seer') { if (g.look) { o.todo = 'night-saw'; o.look = { ...pub(g.look.id), wolf: g.look.wolf }; } else o.cand = L.filter(i => i !== id).map(pub); }
      }
    }
    if (r.ph === 'result') {
      o.win = g.win.includes(id); o.side = g.side; o.out = g.out ? pub(g.out) : null;
      const bad = { duck: 'odd', spy: 'spy', word: 'lead', wolf: 'wolf' }[r.game]; o.bad = g.ids.filter(i => g.role[i] === bad).map(pub);
      o.w = g.w; o.place = g.place; o.word = g.word; o.said = g.said || null; o.ansN = g.ans ? pub(g.ans).n : null; o.solved = !!g.solved;
      if (r.game === 'wolf') o.sp = g.ids.filter(i => ['doc', 'seer'].includes(g.role[i])).map(i => pub(i).n + ' ' + ROLE[g.role[i]]);
      const c = {}; Object.values(g.votes).forEach(t => c[t] = (c[t] || 0) + 1); o.tally = Object.entries(c).sort((a, b) => b[1] - a[1]).map(([i, n]) => [pub(i).n, n]);
    }
    return o;
  }

  /* บอทสำหรับโหมดลองกดคนเดียว */
  function bot(v) {
    const n = v.no, any = a => a[rnd(a.length)];
    switch (v.todo) {
      case 'reveal': case 'turn': case 'talk': case 'king': case 'night-vil': case 'night-saw': return { t: 'ok', n };
      case 'vote': return { t: 'vote', v: any(v.cand).id, n };
      case 'ask': return { t: 'solved', n };
      case 'guess': return { t: 'guess', v: any(v.list), n };
      case 'night-wolf': return { t: 'bite', v: any(v.cand).id, n };
      case 'night-doc': return { t: 'save', v: any(v.cand).id, n };
      case 'night-seer': return { t: 'look', v: any(v.cand).id, n };
    }
    return null;
  }
  return { GAMES, MAX, newRoom, join, act, view, tick, setOn, passHost, bot, rid };
});
