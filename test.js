'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('./engine.js');

function table(game, n=12) {
  const r=E.newRoom('1234',game);r.goal=0;
  for(let i=1;i<=n;i++) E.join(r,'ผู้เล่น '+i);
  const role=k=>r.g.ids.filter(id=>r.g.role[id]===k);
  const view=(id=r.host)=>E.view(r,id);
  const act=(id,t,v)=>E.act(r,id,{t,v,n:r.turnNo});
  const host=(t,v)=>act(r.host,t,v);
  const start=()=>{host('start');assert.equal(r.ph,'reveal');for(const id of r.g.ids)act(id,'ok')};
  const discuss=()=>{
    let i=0;
    while(r.ph==='turn' && i++<50) act(view().cur.id,'ok');
    assert.equal(r.ph,'talk');
    host('force');
    assert.equal(r.ph,'vote');
  };
  const vote=target=>{
    const eligible=r.g.ids.filter(id=>!r.g.dead.includes(id));
    for(const id of eligible) {
      const v=view(id);
      assert.equal(v.todo,'vote');
      act(id,'vote',id===target?v.cand[0].id:target);
    }
  };
  return {r,role,view,act,host,start,discuss,vote};
}

test('12 players keep their own totals across all games and king, even after a reconnect',()=>{
  const {r,role,view,act,host,start,discuss,vote}=table('word');
  host('level','hard');
  start();
  const lead=role('lead')[0], ans=r.g.ans, guess=role('guess')[0];
  assert.equal(view(ans).mine.b,r.g.word);
  assert.match(view(ans).mine.h,/ผู้นำ/);
  assert.match(view(lead).mine.h,/Insider/);
  assert.equal(view(guess).mine.b,'นักทาย');
  assert.equal(view(guess).word,undefined);
  act(guess,'solved');assert.equal(r.ph,'ask');
  act(ans,'solved');assert.equal(view(guess).word,r.g.word);
  assert(!view(guess).cand.some(p=>p.id===ans));
  vote(lead);
  assert.equal(r.ph,'result');
  assert.equal(view(ans).me.score,4);
  assert.equal(view(guess).me.score,4);
  assert.equal(view(lead).me.score,0);
  assert.equal(view().completed,1);
  const scores=r.P.map(p=>p.score);
  host('king'); assert.equal(r.ph,'king');
  act(r.g.king,'ok');assert.equal(r.ph,'king');act(r.g.king,'order',{i:'own'});act(r.g.king,'ok');assert.equal(r.ph,'result');
  act(ans,'solved');host('force');E.tick(r,Date.now()+200000);
  assert.deepEqual(r.P.map(p=>p.score),scores);
  E.setOn(r,guess,false);E.setOn(r,guess,true);
  host('lobby');host('game','spy');
  assert.equal(view(guess).me.score,4);
  start();discuss();
  const spy=role('spy')[0], local=role('local')[0];
  const before=new Map(r.P.map(p=>[p.id,p.score]));
  vote(spy);assert.equal(r.ph,'guess');
  assert.equal(view(local).me.score,before.get(local));
  act(spy,'guess',r.g.place);
  assert.equal(r.ph,'result');
  assert.equal(view(spy).me.score-before.get(spy),4);
  assert.equal(view(local).me.score-before.get(local),1);
  host('lobby');host('game','duck');start();discuss();
  vote(role('odd')[0]);
  assert.equal(r.g.side,'town');
  host('lobby');host('game','wolf');start();
  const wolves=role('wolf');
  assert.equal(wolves.length,3);
  const saved=role('vil').slice(0,2);
  const doc=role('doc')[0];
  for(let i=0;i<wolves.length;i++) {
    assert.equal(r.ph,'night');
    const target=saved[i%2];
    for(const wolf of wolves.slice(i))act(wolf,'bite',target);
    act(doc,'save',target);host('force');
    assert.equal(r.g.bit,null);
    discuss();vote(wolves[i]);
    if(i<2){assert.equal(r.ph,'dayend');host('force')}
  }
  assert.equal(r.ph,'result');
  assert.equal(view().completed,4);
  assert([4,5].includes(r.P.find(p=>p.id===doc).byGame.wolf)); // +1 ถ้าที่ 1 แพ้
  assert(r.P.every(p=>p.played===4&&p.score===Object.values(p.byGame).reduce((a,b)=>a+b)));
  assert(r.P.every(p=>p.score<=20&&p.wins<=4));
  const fresh=E.newRoom('4321','duck');
  assert.equal(E.join(fresh,r.P[0].n).score,0);
});

test('wolf marks and pack membership stay private while aiming and after locking',()=>{
  const {r,role,view,act,start}=table('wolf');
  start();
  const [a,b,c]=role('wolf'), villager=role('vil')[0];
  assert.equal(view(a).pack.length,2);
  assert.equal(view(a).mine.list.length,2);
  assert(!view(a).cand.some(p=>p.id===c));
  act(a,'aim',villager);
  const peer=()=>view(b).cand.find(p=>p.id===villager).by;
  assert.deepEqual(peer(),['✓ '+view(a).me.n]);
  act(a,'bite',villager);
  assert.deepEqual(peer(),['✓✓ '+view(a).me.n]);
  act(b,'aim',villager);
  assert.equal(view(a).packVotes[0].target,view(villager).me.n);
  assert.equal(view(c).cand.find(p=>p.id===villager).by.length,2);
  for(const id of r.g.ids.filter(id=>r.g.role[id]!=='wolf')){
    const v=view(id);
    assert(!v.pack&&!v.packVotes&&!v.mine.list&&!v.aim);
    assert(!v.cand?.some(p=>p.by));
    assert(!v.P.some(p=>p.bonus||p.gain||p.tok));
  }
});

test('choose difficulty as host, no repeated cards, no points for unsolved or cancelled rounds',()=>{
  const {r,view,act,host,start}=table('word',4);
  act(r.P[1].id,'level','easy'); host('level','fake');assert.equal(view().level,'mixed');
  const words=new Set(), cats=new Set();
  for(const level of ['easy','hard']) {
    host('level',level);
    for(let i=0;i<256;i++) {
      start();
      assert(!words.has(r.g.word),'repeated word '+r.g.word);
      words.add(r.g.word);cats.add(r.g.cat);
      if(i%3===0)act(r.g.ans,'giveup');
      if(i%3===1)E.tick(r,r.end+1);
      if(i%3!==2)assert.equal(view().side,'none');
      host('lobby');
    }
  }
  assert.equal(words.size,512);
  assert.equal(cats.size,16);
  host('level','mixed');const last=r.lastWord;start();
  assert.notEqual(last,r.g.word);
  assert(r.P.every(p=>!p.played&&!p.score&&!p.wins));
  assert.equal(view().completed,0);
});

test('stealth, late joiners, and reconnecting from the result screen',()=>{
  const {r,role,view,act,start,discuss}=table('duck',6);
  start();discuss();
  const odd=role('odd')[0],[a,b]=role('main');
  const extra=E.join(r,'คนมาทีหลัง');
  assert(!view(extra.id).me.in);
  for(const id of r.g.ids)act(id,'vote',id===a?b:a);
  assert.equal(view(odd).me.score,4);
  assert.equal(view(extra.id).me.score,0);
  assert.equal(extra.played,0);
  assert.equal(view(a).me.score,0);
  for(let i=0;i<10;i++)assert.equal(view(odd).me.score,4);
});

test('a tied first vote gives no bonus and replaying a stale ballot has no effect',()=>{
  const {r,view,role,start,discuss,act}=table('duck',4);
  start();discuss();
  const [a,b,c]=role('main'), odd=role('odd')[0], first=r.turnNo;
  act(a,'vote',odd);act(b,'vote',odd);act(odd,'vote',a);act(c,'vote',a);
  assert.equal(r.ph,'vote');assert(view(a).re);
  E.act(r,a,{t:'vote',v:odd,n:first});assert.equal(view(a).dn,0);
  act(a,'vote',odd);act(b,'vote',a);act(c,'vote',a);act(odd,'vote',a);
  assert.equal(view(b).me.score,0);assert.equal(view(a).me.score,1);
  assert.equal(view(odd).me.score,3);
});

const settle=(r,limit=4000)=>{let i=0;while(r.ph!=='result'&&r.ph!=='lobby'){assert(++i<limit,'stuck in '+r.ph);let moved=false;
  for(const p of r.P){const a=E.bot(E.view(r,p.id));if(a&&i%7){E.act(r,p.id,a);moved=true}}
  if(!moved||i%7===0){if(r.end)E.tick(r,r.end);else E.act(r,r.host,{t:'force',n:r.turnNo})}}};

test('liar dice: cups stay secret, raises must go up, and the wrong side loses a die',()=>{
  const {r,view,act,host}=table('dice',2);host('start');
  assert.equal(r.ph,'dice');const a=r.g.cur,b=r.g.ids.find(i=>i!==a);
  r.g.cup[a]=[4,4,4,1,2];r.g.cup[b]=[4,1,2,3,6];
  assert.deepEqual(view(a).cup,[4,4,4,1,2]);assert(view(a).dice.every(d=>!d.cup));
  assert(!JSON.stringify(view(a)).includes('[4,1,2,3,6]'));
  act(a,'liar');act(b,'bid',{n:9,f:1});assert.equal(r.g.bid,null);
  for(const bad of [{n:0,f:1},{n:11,f:1},{n:2,f:7},{n:1.5,f:2},null,'x'])act(a,'bid',bad);
  assert.equal(r.g.bid,null);
  act(a,'bid',{n:3,f:4});assert.equal(r.g.cur,b);
  act(b,'bid',{n:3,f:3});act(b,'bid',{n:3,f:4});assert.equal(r.g.cur,b);
  act(b,'bid',{n:4,f:4});act(a,'liar');
  assert.equal(r.ph,'open');assert.equal(view().open.c,4);assert.equal(view().open.lose.id,a);assert.equal(view(b).dice.length,2);assert(view(b).dice.every(d=>d.cup));
  E.tick(r,r.end);assert.equal(r.g.dice[a],4);assert.equal(r.g.cur,a);
  settle(r);const w=r.g.win;assert.equal(w.length,1);assert.equal(r.P.find(p=>p.id===w[0]).score,3);
  const big=table('dice',9);assert.throws(()=>big.host('start'),/สูงสุด 8/);
});

const hits=(r,id)=>r.g.sips[id]||0;

test('forbidden word: you never receive your own word, one slip counts once, a wrong tap can be undone',()=>{
  const {r,view,act,host}=table('taboo',6);host('time',3);assert.equal(r.askMin,3);host('start');
  assert.equal(r.ph,'chat');const [a,b,c]=r.g.ids.filter(i=>i!==r.host); // เจ้าห้องยกเลิกแทนใครก็ได้ เลยไม่เอามาทดสอบ
  assert.equal(new Set(Object.values(r.g.tw)).size,6);
  for(const id of r.g.ids){const v=view(id);assert.equal(v.tb.w.find(x=>x.id===id).w,null);assert(v.tb.w.filter(x=>x.id!==id).every(x=>x.w===r.g.tw[x.id]));assert(!JSON.stringify(v.tb).includes('"'+r.g.tw[id]+'"'))}
  const w=r.g.tw[a],end=r.end;
  act(a,'catch',{id:a,k:0});assert.equal(r.g.k[a],0);
  act(b,'catch',{id:a,k:0});act(c,'catch',{id:a,k:0});
  assert.equal(r.g.hits[a],1);assert.notEqual(r.g.tw[a],w);assert.equal(view(a).tb.log[0].w,w);assert.equal(r.end,end);
  act(c,'uncatch');assert.equal(r.g.hits[a],1);act(b,'uncatch');assert.equal(r.g.hits[a],0);act(b,'uncatch');assert.equal(r.g.hits[a],0);
  for(const bad of [null,{},{id:'x',k:0},{id:b},'z'])act(c,'catch',bad);
  act(c,'catch',{id:a,k:r.g.k[a]});act(c,'catch',{id:b,k:0});
  E.tick(r,r.end);assert.equal(r.ph,'result');
  for(const p of r.P)assert.equal(p.score,[a,b].includes(p.id)?0:3);
  const t=table('taboo',2);t.host('start');E.tick(t.r,t.r.end);assert.equal(t.r.g.side,'none');
});

test('Insider gives no hints while asking',()=>{
  const {r,role,view,start}=table('word',6);start();const g=role('guess')[0];
  for(const t of [.3,.6,.95]){r.end=Date.now()+r.dur*1000*(1-t);const v=view(g);E.tick(r,Date.now());assert.equal(v.hint,undefined);assert(!JSON.stringify(v).includes(r.g.word)&&!JSON.stringify(v).includes(r.g.cat))}
});

test('not drinking: nobody is charged, and only the host switches mode',()=>{
  const {r,act,host,view}=table('bomb',5);act(r.P[1].id,'mode','devil');host('mode','x');assert.equal(r.mode,'fun');
  host('start');assert.equal(r.ph,'arm');E.tick(r,r.end);E.tick(r,r.end);assert.equal(r.ph,'boom');assert.equal(view().tick,undefined);
});

test('one card: you see everyone but yourself, chips always add up',()=>{
  const {r,view,act,host}=table('poker',3);host('start');const [a,b,c]=r.g.ids;
  for(const i of r.g.ids){const v=view(i);assert.equal(v.pk.find(p=>p.id===i).card,null);assert(v.pk.filter(p=>p.id!==i).every(p=>p.card>0));assert(v.pk.every(p=>p.pick===undefined))}
  Object.assign(r.g.hand,{[a]:9,[b]:5,[c]:12});
  act(a,'fight');act(a,'fold');act(b,'fight');assert.equal(r.ph,'hand');act(c,'fold');assert.equal(r.ph,'show');
  assert.deepEqual([a,b,c].map(i=>r.g.chips[i]),[14,7,9]);
  E.tick(r,r.end);for(const i of r.g.ids)act(i,'fold');assert.deepEqual([a,b,c].map(i=>r.g.chips[i]),[14,7,9]);
  E.tick(r,r.end);Object.assign(r.g.hand,{[a]:8,[b]:8,[c]:3});for(const i of r.g.ids)act(i,'fight');
  assert.deepEqual([a,b,c].map(i=>r.g.chips[i]),[15,8,6]);
  E.tick(r,r.end);E.tick(r,r.end);assert(r.g.ids.every(i=>r.g.gain[i]===0));
  settle(r);assert(Object.values(r.g.chips).every(x=>x>=0));
});

test('small games finish for every table size, survive people leaving, and return to the lobby when one is left',()=>{
  for(const game of ['bomb','dice','taboo','poker'])for(let n=2;n<=(game==='dice'?8:20);n++)for(let k=0;k<12;k++){
    const t=table(game,n);t.host('start');
    if(k%3===1&&n>2)for(let i=0;i<k;i++){for(const p of t.r.P){const a=E.bot(E.view(t.r,p.id));if(a)E.act(t.r,p.id,a)}}
    if(k%3===1){const q=t.r.P[k%n];E.act(t.r,q.id,{t:'leave'});if(n===2){assert.equal(t.r.ph,'lobby');continue}}
    if(k%3===2)E.setOn(t.r,t.r.P[n-1].id,false);
    settle(t.r);for(const p of t.r.P)E.view(t.r,p.id);
    if(t.r.ph==='result'&&t.r.g.win.length){t.host('king');assert.equal(t.r.ph,'king');assert(t.r.g.win.includes(t.r.g.king));t.r.P.forEach(p=>E.view(t.r,p.id))}
  }
  const t=table('bomb',2);t.host('start');const [a,b]=t.r.g.ids;
  for(let i=0;i<3;i++){E.tick(t.r,t.r.end);if(t.r.g.hold!==(i?a:b))t.act(t.r.g.hold,'ok');E.tick(t.r,t.r.end);E.tick(t.r,t.r.end)}
  assert.deepEqual(t.r.g.win,[b]);
});

function solo(game){
 const t=E.practice('คนเล่น',game);
 return {...t,send:(type,v)=>t.play({t:type,v,n:t.read().no})};
}

test('bot practice can finish all eight games with a single human',ctx=>{
 let time=Date.now();ctx.mock.method(Date,'now',()=>time);
 for(const game of Object.keys(E.GAMES)){
  const t=solo(game);
  t.send('start');
  let now=Date.now();
  for(let i=0;i<1200;i++){
   const v=t.read();
   if(v.ph==='result')break;
   if(v.ph==='chat')t.send('advance')
   else if(v.todo){const a=E.bot(v);if(a)t.play(a)}
   else if(['show','boom','open','dayend','arm','ko'].includes(v.ph))t.send('advance');
   time=now+=400;t.step(now);
  }
  assert.equal(t.read().ph,'result',game+' '+t.read().ph);
 }
});

test('first practice starts with the human holding the bomb, lesson shortcuts reset size',()=>{
 const t=solo();assert.equal(t.read().game,'bomb');assert.equal(t.read().P.length,3);
 t.send('start');assert.equal(t.read().hold.id,t.read().me.id);t.send('lobby');
 for(const [k,n] of [['duck',4],['spy',6]]){
  t.send('lesson',k);assert.equal(t.read().P.length,n);
  t.send('start');t.send('ok');
  let time=Date.now();
  for(let i=0;i<80&&t.read().ph!=='talk';i++){
    if(t.read().todo==='turn')t.send('ok');
    t.step(time+=2000);
  }
  assert.equal(t.read().ph,'talk');const lines=t.read().lines;
  assert.equal(lines.length,k==='duck'?6:12);
  if(k==='spy')assert(lines.every(x=>x.reply&&x.text.endsWith('?')));
  else assert.equal(new Set(lines.map(x=>x.text)).size,6);
  t.send('ok');t.step(time+=1000);t.step(time+=3000);
  assert.equal(t.read().ph,'vote');assert.deepEqual(t.read().lines,lines);
  t.send('lobby');
 }
});

const H=(r,id)=>r.P.find(p=>p.id===id);
const mode=(game,n,m)=>{const t=table(game,n);t.host('mode',m);assert.equal(t.r.mode,m);return t};
const mineOf=(t,id)=>t.view(id).tick?.find(x=>x.id===id);
const rested=r=>r.P.forEach(p=>p.last=0);

test('time bomb: a blast knocks you out, the fuse stays secret, survivors win',()=>{
  const {r,view,act,host}=table('bomb',6);
  act(r.P[1].id,'start');assert.equal(r.ph,'lobby');host('start');const out=[];
  for(let n=0;n<3;n++){
    assert.equal(r.ph,'arm');assert(view().topic);E.tick(r,r.end);assert.equal(r.ph,'bomb');
    const fuse=r.end,lo=[22,16,10][n],hi=[50,40,28][n];
    assert(fuse-Date.now()>lo*1000-900&&fuse-Date.now()<=hi*1000);
    for(const p of r.P){const v=view(p.id);assert.equal(v.left,null);assert(!JSON.stringify(v).includes(String(fuse)));assert(!JSON.stringify(v).includes(String(r.g.hotAt)));assert.equal(v.todo,p.id===r.g.hold?'bomb':null);assert(!v.hot)}
    E.tick(r,r.g.hotAt);assert.equal(r.ph,'bomb');assert(view().hot);
    const a=r.g.hold,b=view().nx.id;
    act(b,'ok');assert.equal(r.g.hold,a);act(a,'ok');assert.equal(r.g.hold,b);assert.equal(r.end,fuse);
    const x=r.g.hold;out.push(x);E.tick(r,fuse);assert.equal(r.ph,'boom');assert(view(x).me.out);E.tick(r,r.end);
    assert(!out.includes(r.g.hold)||r.ph==='result');
  }
  assert.equal(r.ph,'result');assert.equal(new Set(out).size,3);assert.deepEqual([...r.g.lose].sort(),[...out].sort());
  for(const p of r.P){const hit=out.includes(p.id);assert.equal(p.score,hit?0:3);assert.equal(view(p.id).win,!hit)}
  const d=table('bomb',2);d.host('start');const [a]=d.r.g.ids;
  for(let k=0;k<2;k++){E.tick(d.r,d.r.end);d.r.g.hold=a;E.tick(d.r,d.r.end);E.tick(d.r,d.r.end)}
  assert.equal(d.r.ph,'result');assert.deepEqual(d.r.g.lose,[a]);
});

test('small games: first wins 3, middle survives with 1, last loses; a full tie scores nothing',()=>{
  const {r,host}=table('poker',4);host('start');const [a,b,c,d]=r.g.ids;r.g.rn=4;
  r.g.chips={[a]:20,[b]:9,[c]:9,[d]:2};for(const i of r.g.ids)r.g.pick[i]='fold';E.tick(r,r.end);
  Object.assign(r.g.chips,{[a]:20,[b]:9,[c]:9,[d]:2});E.tick(r,r.end);
  assert.deepEqual([a,b,c,d].map(i=>H(r,i).score),[3,1,1,0]);assert.deepEqual(r.g.lose,[d]);
  const t=table('dice',4);t.host('start');const g=t.r.g;g.dice=Object.fromEntries(g.ids.map((i,k)=>[i,k?k+1:1]));
  t.act(g.cur,'bid',{n:2,f:6});g.cup={[g.ids[0]]:[1],[g.ids[1]]:[1],[g.ids[2]]:[1],[g.ids[3]]:[1]};g.bid.by=g.ids[0];t.act(g.ids[2],'liar');
  assert.equal(g.open.lose,g.ids[0]);E.tick(t.r,t.r.end);assert.equal(t.r.ph,'result');assert.deepEqual(g.lose,[g.ids[0]]);assert.deepEqual(g.win,[g.ids[3]]);
});

test('liar dice: anyone but the bidder may call, once',()=>{
  const {r,view,act,host}=table('dice',5);host('start');const a=r.g.cur,o=r.g.ids.filter(i=>i!==a);
  act(o[0],'liar');assert.equal(r.ph,'dice');assert.equal(view().least,2);act(a,'bid',{n:1,f:6});assert(!r.g.bid);act(a,'bid',{n:2,f:3});const far=o.find(i=>i!==r.g.cur),old=r.turnNo;
  assert(view(far).call&&!view(far).todo&&!view(a).call);act(a,'liar');assert.equal(r.ph,'dice');
  act(far,'liar');assert.equal(r.ph,'open');assert.equal(r.g.open.by,far);
  E.act(r,o[1],{t:'liar',n:old});assert.equal(r.g.open.by,far);
});

test('forbidden word: three hearts, double loss at the end, last catch can still be undone',()=>{
  const {r,view,act,host}=table('taboo',5);host('time',2);host('start');
  const [a,b]=r.g.ids.filter(i=>i!==r.host),hp=i=>view().tb.w.find(x=>x.id===i).hp;
  act(b,'catch',{id:a,k:0});assert.equal(hp(a),2);
  r.end=Date.now()+29000;E.tick(r,Date.now());assert(view().tb.hell);assert.equal(r.ph,'chat');
  r.g.hitAt={};act(b,'catch',{id:a,k:1});assert.equal(r.ph,'ko');assert.equal(hp(a),0);assert.equal(view().tb.ko.id,a);
  act(r.g.ids.find(i=>![a,b,r.host].includes(i)),'uncatch');assert.equal(r.ph,'ko');
  act(b,'uncatch');assert.equal(r.ph,'chat');assert.equal(hp(a),2);assert(r.end-Date.now()>25000&&r.end-Date.now()<30000);assert.equal(r.dur,120);
  act(b,'catch',{id:a,k:r.g.k[a]});E.tick(r,r.end);assert.equal(r.ph,'result');assert.deepEqual(r.g.lose,[a]);
  assert.equal(H(r,a).score,0);assert.equal(H(r,b).score,3);
});

test('kid mode: one random loser per game, whoever drank least goes first, a card passes it on',()=>{
  const t=mode('bomb',6,'kid'),{r,host,view,act}=t,play=()=>{host('start');while(r.ph!=='result'){assert(!view().tick);E.tick(r,r.end)}};
  play();assert.equal(r.g.lose.length,3);assert.equal(r.g.tick.length,1);const one=r.g.tick[0].id;assert(r.g.lose.includes(one));
  assert.equal(view().drinks.length,1);assert.equal(view().lot.length,3);
  const event=mineOf(t,one).event;
  H(r,one).shield=1;act(one,'card',event);assert.equal(mineOf(t,one).kind,'card');assert.equal(H(r,one).shield,0);
  const next=r.g.tick.find(x=>x.kind==='drink');assert(next&&r.g.lose.includes(next.id)&&next.id!==one);assert.equal(r.g.sips[one],0);
  for(let k=0;k<20;k++){rested(r);play();assert(r.g.tick.filter(x=>x.kind==='drink').length===1);
    const x=r.g.tick.find(x=>x.kind==='drink').id;assert(r.g.lose.every(i=>(r.drunk[i]||0)>=(r.drunk[x]-1)))}
  host('lobby');play();assert(r.g.tick.length<=1); // คนที่เพิ่งดื่มไม่โดนซ้ำใน 1 นาที
});

test('devil mode: every slip costs one, same moment is merged, rest within a minute, never above three',()=>{
  const t=mode('duck',12,'devil'),{r,act,host,view,role,discuss}=t;t.start();discuss();
  const wrong=role('main')[0];for(const i of r.g.ids)act(i,'vote',i===wrong?role('main')[1]:wrong);
  assert.equal(r.g.side,'bad');const a=role('main')[1];
  assert.deepEqual(mineOf(t,a).why,['ฝั่งแพ้','โหวตผิดตัว']);assert.equal(r.g.sips[a],1);assert.equal(r.g.tick.length,role('main').length);
  const d=mode('dice',3,'devil');d.host('start');let by,seen=0;const lose=x=>{d.act(d.r.g.cur,'bid',{n:d.view().least,f:1});d.r.g.bid.by=x;d.r.g.bid.n=99;d.act(d.r.g.ids.find(i=>i!==x),'liar');assert.equal(d.r.ph,'open')};
  const x=d.r.g.ids[0];lose(x);assert.equal(mineOf(d,x).kind,'drink');E.tick(d.r,d.r.end);lose(x);assert.equal(mineOf(d,x).kind,'rest');assert.equal(d.r.g.sips[x],1);
  for(const game of Object.keys(E.GAMES))for(const m of ['kid','tipsy','devil'])for(let k=0;k<14;k++){
    const q=mode(game,8,m);let any=0;
    for(let n=0;n<3;n++){q.host('start');for(let i=0;q.r.ph!=='result'&&i<4000;i++){rested(q.r);const before=q.r.ph;for(const p of q.r.P){const a=E.bot(q.view(p.id));if(a)E.act(q.r,p.id,a)}
        if(q.r.ph===before)q.r.end?E.tick(q.r,q.r.end):q.host('force');
        if(q.r.g)for(const id of q.r.g.ids)assert((q.r.g.sips[id]||0)<=3)}
      const tot=Object.values(q.r.g.sips).reduce((a,b)=>a+b,0);any+=tot;if(m==='kid')assert(tot<=1);if(m==='tipsy')assert(Object.values(q.r.g.sips).every(x=>x<=1));
      q.r.P.forEach(p=>q.view(p.id))}
    if(game!=='taboo'&&m==='devil')assert(any>0,game)}
});

test('wolf: who drinks for a wrong vote never separates wolves from villagers',()=>{
  const t=mode('wolf',12,'devil'),{r,role,host,discuss,vote}=t;t.start();const v=role('vil')[0];host('force');discuss();vote(v);
  if(r.ph==='dayend'){const voters=Object.keys(r.g.votes).filter(i=>r.g.votes[i]===v);
    assert.deepEqual(r.g.tick.map(x=>x.id).sort(),voters.sort());assert(role('wolf').some(w=>voters.includes(w)))}
});

test('protection card: two wins earn one, hold one at most, and it refuses a royal order',()=>{
  const {r,host,act,view}=table('bomb',4);const safe=()=>r.P.slice(0,1).map(p=>p.id);
  const play=()=>{host('start');let n=0;while(r.ph!=='result'){if(r.ph==='bomb')r.g.hold=r.P.slice(1).map(p=>p.id).filter(i=>r.g.hp[i]>0)[0];E.tick(r,r.end);assert(++n<50)}};
  play();assert.equal(view().me.shield,false);assert(view().me.near);play();assert(view().me.shield);assert.deepEqual(view().lucky.map(p=>p.id),safe());
  play();play();assert.equal(r.P[0].shield,1);
  host('king');const k=r.g.king;assert.equal(k,r.P[0].id);const o=r.P[1],u=r.P[2];o.shield=u.shield=1;
  act(o.id,'shield');assert.equal(o.shield,1);
  const i=E.ORDERS.findIndex(x=>x.pick===1&&!x.next);act(o.id,'order',{i,ids:[u.id]});assert(!view().order);
  for(const bad of [null,{},{i:99},{i,ids:[]},{i,ids:[k]},{i,ids:[o.id,u.id]},{i:'x'},{i:E.ORDERS.findIndex(x=>x.bar),ids:[]}])act(k,'order',bad);
  assert(!view().order);act(k,'order',{i,ids:[o.id]});assert(view().order.t.includes(o.n));assert(!view().order.t.includes('ดื่ม'));assert(view(o.id).order.mine);
  act(u.id,'shield');assert.equal(u.shield,1);act(o.id,'shield');assert.equal(o.shield,0);assert.deepEqual(view().safe.map(p=>p.id),[o.id]);
  act(k,'ok');assert.equal(r.ph,'result');
});

test('royal orders that change the next game: hell buddies, mirror card, cards banned',()=>{
  const find=k=>E.ORDERS.findIndex(o=>o.k===k);
  const t=mode('bomb',5,'devil'),{r,host,act,view}=t;
  const crown=(k,n)=>{host('king');const g=r.g,m=view(g.king).men.map(p=>p.id).slice(0,n);act(g.king,'order',{i:find(k),ids:m});act(g.king,'ok');assert.equal(r.ph,'result');assert(view().nextRule);return m};
  const finish=()=>{let n=0;while(r.ph!=='result'){E.tick(r,r.end);assert(++n<60)}};
  const boom=x=>{rested(r);while(r.ph!=='bomb')E.tick(r,r.end);r.g.hold=x;E.tick(r,r.end);assert.equal(r.ph,'boom')};
  host('start');finish();const [a,b]=crown('buddy',2);rested(r);host('start');assert(view(a).rule.mine);boom(a);
  assert.equal(mineOf(t,a).kind,'drink');assert.equal(mineOf(t,b).kind,'drink');assert.match(mineOf(t,b).why[0],/บัดดี้/);assert.equal(r.g.tick.length,2);finish();
  assert(!view().nextRule);crown('mirror',0);rested(r);host('start');const x=r.g.ids[0],y=r.g.ids[1];H(r,x).shield=1;boom(x);
  let m=mineOf(t,x);assert(m.mirror.some(p=>p.id===y));act(x,'card',m.event);assert.equal(H(r,x).shield,1);
  E.act(r,x,{t:'card',v:m.event,to:x,n:r.turnNo});assert.equal(H(r,x).shield,1);
  H(r,y).shield=1;E.act(r,x,{t:'card',v:m.event,to:y,n:r.turnNo});assert.equal(H(r,x).shield,0);assert.equal(mineOf(t,x).to,H(r,y).n);assert.equal(mineOf(t,y).kind,'drink');
  const z=mineOf(t,y);assert(!z.mirror.some(p=>p.id===x));E.act(r,y,{t:'card',v:z.event,to:r.g.ids[2],n:r.turnNo});assert.equal(mineOf(t,r.g.ids[2]).kind,'drink');finish();
  crown('nocard',0);host('start');const w=r.g.ids[0];H(r,w).shield=1;boom(w);act(w,'card',mineOf(t,w).event);assert.equal(H(r,w).shield,1);assert(mineOf(t,w).nocard);finish();
  host('start');assert(!view().rule);host('lobby');
  for(const o of E.ORDERS){assert(!/\{[AB]\}/.test(o.t)||o.pick);assert.equal((o.t.match(/\{[AB]\}/g)||[]).length,o.pick||0)}
});

test('undoing a wrong catch gives back the drink, the card and the rest time',()=>{
  const t=mode('taboo',5,'devil'),{r,act,host}=t;host('start');const [a,b]=r.g.ids.filter(i=>i!==r.host);H(r,a).shield=1;
  act(b,'catch',{id:a,k:0});act(a,'card',mineOf(t,a).event);assert.equal(H(r,a).shield,0);
  act(b,'uncatch');assert.equal(H(r,a).shield,1);assert(!mineOf(t,a));assert.equal(r.g.sips[a]||0,0);assert.equal(H(r,a).last,0);
});

test('practice: forbidden words are spoken on screen, wrong calls are refused, scores carry over',ctx=>{
  let time=Date.now();ctx.mock.method(Date,'now',()=>time);
  const t=solo('taboo'),me=t.read().me.id;t.send('start');let caught=0,asked=0,hit=0;
  for(let i=0;i<900&&t.read().ph!=='result';i++){
    t.step(time+=300);const v=t.read();if(v.ph!=='chat')continue;
    if(v.say){asked++;t.send('say',v.say[0]);assert(!t.read().say);if(t.read().tb.w.find(x=>x.id===me).hits)hit=1;continue}
    if(v.line&&caught<2){const w=v.tb.w.find(p=>p.w&&v.line.who===p.n);if(!w)continue;
      if(v.line.text.includes(w.w)){t.send('catch',{id:w.id,k:w.k});caught++;assert.equal(t.read().tb.log[0].by.id,me)}
      else assert.throws(()=>t.send('catch',{id:w.id,k:w.k}),/ยังไม่ได้พูด/)}
  }
  assert.equal(t.read().ph,'result');assert(caught>0);
  const pts=t.read().P.map(p=>p.s);t.send('lobby');t.send('game','wolf');assert.deepEqual(t.read().P.slice(0,pts.length).map(p=>p.s),pts);
});

test('practice bomb: one button passes it on and the bots speak',()=>{
  const t=solo('bomb');t.send('start');t.send('advance');const v=t.read();assert.equal(v.todo,'bomb');assert(!v.say);
  t.send('ok');assert.notEqual(t.read().hold.id,v.me.id);assert.match(t.read().line,/พูดว่า/);
});

test('one tap is enough: no double catch for the same slip, votes can change until everyone has voted',()=>{
  const t=table('taboo',5),{r,act,host}=t;host('start');const [a,b,c]=r.g.ids.filter(i=>i!==r.host);
  act(b,'catch',{id:a,k:0});act(c,'catch',{id:a,k:1});assert.equal(r.g.hits[a],1);r.g.hitAt[a]-=2600;act(c,'catch',{id:a,k:1});assert.equal(r.g.hits[a],2);
  const q=table('duck',5);q.start();q.discuss();const [x,y,z]=q.r.g.ids;
  q.act(x,'vote',y);assert.equal(q.view(x).myvote,y);assert.equal(q.view(y).myvote,null);q.act(x,'vote',z);assert.equal(q.r.g.votes[x],z);q.act(x,'vote',x);assert.equal(q.r.g.votes[x],z);
  assert.equal(q.view(x).dn,1);assert.equal(q.r.ph,'vote');
});

test('after a royal order the host goes straight to the next game',()=>{
  const t=mode('bomb',4,'devil'),{r,host,act,view}=t;host('start');while(r.ph!=='result')E.tick(r,r.end);
  host('king');const k=r.g.king;host('start');assert.equal(r.ph,'king');assert.equal(view(k).todo,'king');
  act(k,'order',{i:E.ORDERS.findIndex(o=>o.next&&!o.pick&&!o.k),ids:[]});assert.equal(view(k).todo,null);
  act(r.P.find(p=>p.id!==r.host).id,'start');assert.equal(r.ph,'king');host('start');assert.equal(r.ph,'arm');assert(view().rule);
});

test('a drink notice in the chat goes away by itself',()=>{
  const t=mode('taboo',4,'devil'),{r,act,host}=t;host('start');const [a,b]=r.g.ids;act(b,'catch',{id:a,k:0});assert(mineOf(t,a));
  r.g.tick[0].at-=9500;E.tick(r,Date.now());assert(!mineOf(t,a));assert.equal(r.g.sips[a],1);
});

const bombs=(t,lose)=>{const {r}=t;t.host('start');let n=0;while(r.ph!=='result'){if(r.ph==='bomb'){const x=lose.find(i=>r.g.hp[i]>0);if(x)r.g.hold=x}E.tick(r,r.end);assert(++n<60)}};

test('bounty: beating a lone leader gives each winner one more, and the last game counts double',()=>{
  const t=table('bomb',5),{r,host,view,act}=t,[a,b,c,d,e]=r.P.map(p=>p.id),s=i=>H(r,i).score;
  act(b,'goal',5);host('goal',7);assert.equal(r.goal,0);host('goal',5);assert.equal(r.goal,5);
  bombs(t,[c,d,e]);assert.equal(s(a),3);assert(!view().boss);
  bombs(t,[b,c,d]);assert.equal(s(a),6);assert.equal(s(e),3);assert(!view().hunted);
  host('lobby');assert.equal(view().boss.id,a);
  bombs(t,[a,b,c]);assert(view().hunted);assert.equal(s(d),4);assert.equal(s(e),7);assert.equal(view(d).P.find(p=>p.id===d).hunt,true);
  bombs(t,[a,b,c]);assert(!view().hunted);assert.equal(s(e),10);
  host('goal',8);assert.equal(r.goal,5);host('lobby');host('goal',5);assert(view().final);
  bombs(t,[e,a,b]);assert(view().hunted&&view().night);assert.equal(s(c),8);assert.equal(s(d),15);assert.equal(r.completed,5);
  assert.throws(()=>host('start'),/ครบ 5 เกม/);host('lobby');host('goal',5);host('goal',8);assert.equal(view().night,false);host('start');assert.equal(r.ph,'arm');
});

test('a drawn last game is replayed, latecomers start level with last place, last place gets help every third game',()=>{
  const t=table('taboo',4),{r,host,view,act}=t;host('goal',5);r.completed=4;r.P.forEach((p,i)=>p.score=10-i);
  host('start');E.tick(r,r.end);assert.equal(r.g.side,'none');assert(!view().night);assert(view().final);
  const late=E.join(r,'มาช้า');assert.equal(late.score,7);assert.equal(late.head,7);assert.equal(E.view(r,late.id).P.find(p=>p.id===late.id).head,7);
  const q=table('bomb',4),[a,b,c,d]=q.r.P.map(p=>p.id);bombs(q,[b,c,d]);bombs(q,[a,c,d]);assert(q.r.P.every(p=>!p.shield));
  bombs(q,[a,b,d]);assert.equal(q.view().gift.id,d);assert.equal(H(q.r,d).shield,1);assert.equal(q.r.P.filter(p=>p.shield).length,1);
});

test('end of the night: podium, last picks a pal, second and third are exempt, then scores reset',()=>{
  for(const m of ['fun','kid','tipsy','devil'])for(const n of [2,3,4,8]){
    const t=mode('bomb',n,m),{r,host,view,act}=t,id=r.P.map(p=>p.id);host('finale');assert.equal(r.ph,'lobby');
    r.completed=3;r.P.forEach((p,i)=>{p.score=(n-i)*3;p.played=3;p.wins=n-i});r.P[n-1].shield=1;
    act(id[1],'finale');assert.equal(r.ph,'lobby');host('finale');assert.equal(r.ph,'final');
    let f=view().fin;assert.equal(f.step,'podium');assert.equal(f.top[0].id,id[0]);assert.equal(f.last.id,id[n-1]);assert.equal(view(id[1]).fin.rank,2);
    assert.deepEqual(f.free.map(p=>p.id),n===2?[]:n<5?[id[1]]:[id[1],id[2]]);
    act(id[1],'finNext');assert.equal(view().fin.step,'podium');host('finNext');
    if(n>4){const last=id[n-1],v=view(last);assert.equal(v.todo,'pal');assert(!v.cand.some(p=>[id[0],id[1],id[2],last].includes(p.id)));assert(!view().cand);
      act(last,'pal',id[1]);act(id[3],'pal',id[4]);assert.equal(view().fin.step,'pal');act(last,'pal',id[3]);assert.equal(view().fin.pal.id,id[3])}
    if(n===4){assert.deepEqual(view(id[3]).cand.map(p=>p.id).sort(),[id[0],id[2]].sort());act(id[3],'pal',id[0])}
    assert.equal(view().fin.step,'order');const k=view(id[0]);assert.equal(k.todo,'finorder');
    assert(!k.men.some(p=>[id[0],...k.fin.free.map(p=>p.id)].includes(p.id)));if(m==='fun')assert(k.men.length<=2);
    const next=E.ORDERS.findIndex(o=>o.next&&!o.pick&&!o.bar),one=E.ORDERS.findIndex(o=>o.pick===1&&!o.next);
    act(id[0],'order',{i:next,ids:[]});if(n>2)act(id[0],'order',{i:one,ids:[id[1]]});act(id[n-1],'order',{i:one,ids:[id[n-1]]});assert.equal(view().fin.step,'order');
    const a=E.bot(k);assert.equal(a.t,'order');act(id[0],'order',a.v);f=view().fin;assert.equal(f.step,'end');assert(f.order.t&&!/[{}]/.test(f.order.t));
    if(m!=='fun'){assert(view(id[n-1]).fin.hit);act(id[n-1],'shield');assert(!view(id[n-1]).fin.hit);assert.equal(r.P[n-1].shield,0)}
    if(n>2){assert(!view(id[1]).fin.hit)}
    const pts=r.P.map(p=>p.score);host('lobby');assert.deepEqual(r.P.map(p=>p.score),pts);host('finale');act(id[1],'night');assert(r.completed);host('night');
    assert.equal(r.ph,'lobby');assert.equal(r.completed,0);assert(r.P.every(p=>!p.score&&!p.shield&&!p.played&&!Object.values(p.byGame).some(Boolean)));host('start');assert.equal(r.ph,'arm');
  }
});

test('the finale survives people leaving and bots can finish it in practice',ctx=>{
  for(let k=0;k<8;k++){const t=table('bomb',8),{r,host}=t;r.completed=2;r.P.forEach((p,i)=>{p.score=8-i;p.played=2});host('finale');
    for(let n=0;n<8&&r.fin&&r.fin.step!=='end';n++){if(n===k%4){const x=[r.fin.last,r.fin.king][k%2];if(H(r,x))E.act(r,x,{t:'leave'})}r.P.forEach(p=>t.view(p.id));t.host('finNext')}
    assert.equal(r.fin.step,'end');r.P.forEach(p=>t.view(p.id));t.host('night');assert.equal(r.ph,'lobby')}
  let time=Date.now();ctx.mock.method(Date,'now',()=>time);const t=solo('bomb');t.send('size',6);t.send('start');
  for(let i=0;i<900&&t.read().ph!=='result';i++){t.step(time+=400);if(['arm','boom'].includes(t.read().ph))t.send('advance')}
  t.send('finale');t.send('finNext');for(let i=0;i<200&&t.read().fin.step!=='end';i++){const v=t.read();if(v.todo)t.play(E.bot(v));t.step(time+=400)}
  assert.equal(t.read().fin.step,'end');t.send('night');assert.equal(t.read().completed,0);assert(t.read().P.every(p=>p.s===0));
});

test('tipsy mode: nobody drinks during play, then every loser drinks exactly one',()=>{
  const t=mode('bomb',6,'tipsy'),{r,host,view,act}=t;host('start');
  while(r.ph!=='result'){assert(!view().tick);E.tick(r,r.end)}
  assert.equal(r.g.lose.length,3);assert.deepEqual(r.g.tick.map(x=>x.id).sort(),[...r.g.lose].sort());assert(r.g.tick.every(x=>x.kind==='drink'));
  const [a,b]=r.g.lose;H(r,a).shield=1;act(a,'card',mineOf(t,a).event);assert.equal(mineOf(t,a).kind,'card');
  assert.equal(r.g.tick.length,3);assert.equal(mineOf(t,b).kind,'drink'); // ใช้การ์ดแล้วไม่ไปโดนคนอื่น
  const d=mode('dice',4,'tipsy'),g=(d.host('start'),d.r.g);g.dice=Object.fromEntries(g.ids.map((i,k)=>[i,k+1]));
  const x=g.ids[0];g.bid={n:99,f:1,by:x};d.act(g.ids[1],'liar');assert.equal(d.r.ph,'open');assert(!d.view().tick);E.tick(d.r,d.r.end);
  assert.equal(d.r.ph,'result');assert.deepEqual(g.tick.map(y=>y.id),[x]);
  const q=mode('duck',8,'tipsy');q.start();q.discuss();const wrong=q.role('main')[0];q.vote(wrong);
  assert.equal(q.r.g.side,'bad');assert.deepEqual(q.r.g.tick.map(y=>y.id).sort(),q.role('main').sort());assert(q.r.g.tick.every(y=>y.why.length===1));
  const z=mode('taboo',4,'tipsy');z.host('start');E.tick(z.r,z.r.end);assert.equal(z.r.g.side,'none');assert.equal(z.r.g.tick.length,0);
  const w=mode('word',5,'tipsy');w.start();w.act(w.r.g.ans,'giveup');assert.equal(w.r.g.tick.length,5);
});
