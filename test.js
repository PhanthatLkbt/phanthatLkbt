'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('./engine.js');

function enableParty(t){
 t.r.finished=true; // fixture for the next game after a completed round
 t.host('party',true);
}
function table(game, n=12) {
  const r=E.newRoom('1234',game);
  for(let i=1;i<=n;i++) E.join(r,'ผู้เล่น '+i);
  const role=k=>r.g.ids.filter(id=>r.g.role[id]===k);
  const view=(id=r.host)=>E.view(r,id);
  const act=(id,t,v)=>E.act(r,id,{t,v,n:r.turnNo});
  const host=(t,v)=>act(r.host,t,v);
  const start=()=>{host('start');if(r.ph==='card')host('start');assert.equal(r.ph,'reveal');for(const id of r.g.ids)act(id,'ok')};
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
  host('party',true);host('king'); assert.equal(r.ph,'king');
  act(r.g.king,'ok');assert.equal(r.ph,'result');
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
  assert.equal(r.P.find(p=>p.id===doc).byGame.wolf,4);
  assert(r.P.every(p=>p.played===4&&p.score===Object.values(p.byGame).reduce((a,b)=>a+b)));
  assert(r.P.every(p=>p.score<=16&&p.wins<=4));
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

test('time bomb: only the holder can pass, the fuse stays secret, and survivors score',()=>{
  const {r,view,act,host}=table('bomb',6);
  act(r.P[1].id,'start');assert.equal(r.ph,'lobby');
  host('start');
  for(let n=0;n<3;n++){
    assert.equal(r.ph,'arm');assert(view().topic);
    E.tick(r,r.end);assert.equal(r.ph,'bomb');
    const fuse=r.end;
    assert(fuse-Date.now()>19000&&fuse-Date.now()<=60000);
    for(const p of r.P){const v=view(p.id);assert.equal(v.left,null);assert(!JSON.stringify(v).includes(String(fuse)));assert.equal(v.todo,p.id===r.g.hold?'bomb':null)}
    const from=r.g.hold,to=view().nx.id,old=r.turnNo;
    act(to,'ok');assert.equal(r.g.hold,from);
    act(from,'ok');assert.equal(r.g.hold,to);assert.equal(r.end,fuse);
    E.act(r,from,{t:'ok',n:old});assert.equal(r.g.hold,to);
    if(n===1){const off=view().nx.id;E.setOn(r,off,false);assert.notEqual(view().nx.id,off);E.setOn(r,off,true)}
    E.tick(r,fuse);assert.equal(r.ph,'boom');assert.equal(r.g.hits[to]>0,true);
    act(to,'ok');assert.equal(r.g.hold,to);
    E.tick(r,r.end);
  }
  assert.equal(r.ph,'result');
  for(const p of r.P){const hit=!!r.g.hits[p.id];assert.equal(p.score,hit?0:3);assert.equal(p.byGame.bomb,p.score);assert.equal(view(p.id).win,!hit)}
  host('party',true);host('king');assert.equal(r.ph,'king');assert(!r.g.hits[r.g.king]);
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

test('fun mode never hands out sips; only the host switches mode',()=>{
  const {r,act,host,view}=table('bomb',5);act(r.P[1].id,'mode','bar');host('mode','x');assert.equal(r.mode,'fun');
  host('start');assert.equal(r.ph,'arm');E.tick(r,r.end);E.tick(r,r.end);assert.equal(r.ph,'boom');assert.equal(view().tick,undefined);
});

test('drinking mode: partners share one opportunity each, cap of 3, pass becomes a mission, shield blocks',()=>{
  const {r,act,host,view}=table('bomb',6);enableParty({r,host});host('mode','bar');host('start');
  assert.equal(r.ph,'pair');assert.equal(view().pair.length,2);E.tick(r,r.end);assert.equal(r.ph,'arm');
  const [x,y]=r.pair,z=r.g.ids.find(i=>!r.pair.includes(i));
  const boom=id=>{while(r.ph!=='bomb')E.tick(r,r.end);r.g.hold=id;E.tick(r,r.end);assert.equal(r.ph,'boom')};
  boom(x);assert.equal(hits(r,x),1);assert.equal(hits(r,y),1);assert.equal(view().tick.length,2);
  const evt=view(x).tick.find(t=>t.id===x).event;
  act(x,'pass',evt);const m=view(x).tick.find(t=>t.id===x);assert.equal(m.kind,'mission');assert(m.m);
  assert.equal(m.duo,true);
  act(z,'pass',evt);act(y,'pass',evt);
  assert.equal(view(y).tick.find(t=>t.id===y).m,m.m);
  act(y,'drank',evt);assert.equal(view().tick.length,1);
  boom(z);assert.equal(hits(r,z),1);assert.equal(hits(r,x),1);
  r.P.find(p=>p.id===z).shield=1;boom(z);assert.equal(hits(r,z),1);assert.equal(view().tick[0].kind,'shield');assert.equal(r.P.find(p=>p.id===z).shield,0);
  const t=table('taboo',4);enableParty(t);t.host('mode','bar');t.host('start');E.tick(t.r,t.r.end);const g=t.r.g,[a]=t.r.pair,o=g.ids.find(i=>!t.r.pair.includes(i));
  for(let i=0;i<6;i++)t.act(o,'catch',{id:a,k:g.k[a]});
  assert.equal(g.hits[a],6);assert(t.r.pair.every(i=>hits(t.r,i)===3));
  t.act(o,'uncatch');assert.equal(g.hits[a],5);
});

test('drinking mode is fair: pairs rotate and no one passes the cap in any game',()=>{
  const {r,host}=table('bomb',6);enableParty({r,host});host('mode','bar');
  for(let i=0;i<6;i++){host('start');if(r.ph==='card')host('start');assert.equal(r.ph,'pair');host('lobby')}
  assert(r.P.every(p=>r.pairs[p.id]===2));
  for(const game of ['duck','spy','word','wolf','bomb','dice','taboo','poker'])for(let k=0;k<25;k++){
    const t=table(game,8);enableParty(t);t.host('mode','bar');let seen=0;
    for(let n=0;n<4;n++){t.host('start');if(t.r.ph==='card')t.host('start');
      E.tick(t.r,t.r.end);settle(t.r);if(t.r.ph==='lobby')break;
      for(const id of t.r.g.ids){const c=hits(t.r,id);assert(c<=3);seen+=c}
      assert(t.r.P.filter(p=>p.shield).length<=n+1);if(t.r.g.lucky)assert(t.r.P.find(p=>p.id===t.r.g.lucky).shield);t.r.P.forEach(p=>E.view(t.r,p.id))}
    if(game!=='taboo')assert(seen>0,game)}
});

test('wolf: a ticket never reveals who the wolves are',()=>{
  const {r,role,host,discuss,vote,act}=table('wolf',12);enableParty({r,host});host('mode','bar');host('start');E.tick(r,r.end);
  for(const id of r.g.ids)act(id,'ok');const v=role('vil')[0];host('force');discuss();vote(v);
  if(r.ph==='dayend'){const voters=Object.keys(r.g.votes).filter(i=>r.g.votes[i]===v),own=r.g.tick.filter(t=>t.why.includes('โหวตชาวบ้านออก')).map(t=>t.id);
    assert.deepEqual(own.sort(),voters.sort());assert(role('wolf').some(w=>own.includes(w)))}
});

test('no automatic card after three games, and a shield for two wins in a row skips a mission',()=>{
  const {r,host,act,view}=table('bomb',4);
  enableParty({r,host});for(let n=1;n<=6;n++){host('start');
    assert.equal(r.ph,'arm',String(n));const lose=r.P[3].id;
    while(r.ph!=='result'){while(r.ph!=='bomb'&&r.ph!=='result')E.tick(r,r.end);if(r.ph==='bomb'){r.g.hold=lose;E.tick(r,r.end);while(r.ph==='boom')E.tick(r,r.end)}}
    assert.equal(r.P.filter(p=>p.shield).length,n<2?0:n===2?1:Math.min(3,n-1));assert(!r.P[3].shield)}
  host('party',true);host('king');const s=r.P.find(p=>p.shield&&p.id!==r.g.king).id;
  act(r.g.king,'shield');assert.equal(view().safe,undefined);act(s,'shield');act(s,'shield');
  assert.equal(view().safe.length,1);assert.equal(r.P.find(p=>p.id===s).shield,0);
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
    if(t.r.ph==='result'&&t.r.g.win.length){t.host('party',true);t.host('king');assert.equal(t.r.ph,'king');assert(t.r.g.win.includes(t.r.g.king));t.r.P.forEach(p=>E.view(t.r,p.id))}
  }
  const t=table('bomb',2);t.host('start');const [a,b]=t.r.g.ids;
  for(let i=0;i<3;i++){E.tick(t.r,t.r.end);if(t.r.g.hold!==(i?a:b))t.act(t.r.g.hold,'ok');E.tick(t.r,t.r.end);E.tick(t.r,t.r.end)}
  assert.deepEqual(t.r.g.win,[b]);
});

test('wrong vote plus loss and partners produce one optional shot each, even with a shield',()=>{
  for(const shield of [false,true]){
    const {r,act,host,view,role,discuss}=table('duck',12);
    enableParty({r,host});host('mode','bar');host('start');E.tick(r,r.end);
    for(const i of r.g.ids)act(i,'ok');
    discuss();
    const [a,b,wrong]=role('main');
    r.pair=[a,b];r.P.find(p=>p.id===a).shield=shield?1:0;
    for(const i of r.g.ids)act(i,'vote',i===wrong?a:wrong);
    assert.equal(r.g.side,'bad');
    for(const id of [a,b]){
      const personal=view(id).tick.filter(x=>x.id===id);
      assert.equal(personal.length,1);
      const t=personal[0],blocked=id===a&&shield;
      assert.equal(t.kind,blocked?'shield':'sip');
      assert.equal(t.k,blocked?0:1);
      assert.equal(hits(r,id),blocked?0:1);
      assert.deepEqual(t.why,['ฝั่งแพ้','โหวตผิดตัว']);
    }
    const seen=view(wrong).tick.find(x=>x.id===a);
    assert.equal(seen.why,undefined);
    assert.equal(seen.event,undefined);
    assert.equal(seen.m,undefined);
    const score=view(b).me.score,t=view(b).tick.find(x=>x.id===b);
    act(b,'drank',t.event);act(b,'drank',t.event);act(b,'pass',t.event);
    assert.equal(view(b).me.score,score);
    assert(!view(b).tick.some(x=>x.id===b));
  }
});

test('rapid repeated taboo calls cannot queue drinks or close a new task with an old response',()=>{
  const {r,act,host,view}=table('taboo',4);
  enableParty({r,host});host('mode','bar');host('start');E.tick(r,r.end);
  const [x,y]=r.pair,by=r.g.ids.find(id=>!r.pair.includes(id));
  const ticket=id=>view(id).tick?.find(t=>t.id===id);
  act(y,'dry',true);
  assert.equal(view(y).me.dry,true);
  assert.equal(view(by).P.find(p=>p.id===y).dry,undefined);
  act(by,'catch',{id:x,k:0});
  assert.equal(ticket(x).k,1);assert.equal(ticket(y).kind,'mission');
  const stale=ticket(x).event;
  act(by,'catch',{id:x,k:0});assert.equal(hits(r,x),1);
  act(by,'catch',{id:x,k:1});
  assert.equal(ticket(x).kind,'mission');assert.equal(ticket(x).k,0);
  act(x,'drank',stale);assert(ticket(x));
  assert.equal(ticket(x).m,ticket(y).m);
  act(by,'uncatch');
  assert.equal(hits(r,x),1);assert.equal(hits(r,y),1);
});

test('poll votes stay private until reveal, reconnect, skip and ties never change scores or shields',()=>{
  const {r,act,host,view}=table('wolf',4);
  const [a,b,c,d]=r.P.map(p=>p.id);
  act(b,'warmup');assert.equal(r.ph,'lobby');
  host('warmup');assert.equal(r.ph,'card');
  const first=r.turnNo;
  assert(view().card.poll&&view().card.warmup);
  assert.equal(view().tick,undefined);
  host('pickPoll',3);assert.equal(view().card.count,0);
  host('pickPoll',0);host('pickPoll',1);act(b,'pickPoll',1);
  act(c,'showPoll');assert.equal(view(c).card.teams,undefined);
  assert.equal(view(c).card.votes,undefined);assert.equal(view(c).card.mine,null);
  E.setOn(r,b,false);E.setOn(r,b,true);
  assert.equal(view().card.mine,0);assert.equal(view(b).card.mine,1);
  assert.equal(view(c).card.count,2);
  act(c,'pickPoll',0);act(d,'pickPoll',1);
  assert.deepEqual(view().card.teams.map(a=>a.length),[2,2]);
  assert.equal(r.end,0);assert.equal(r.completed,0);
  assert(r.P.every(p=>!p.score&&!p.streak&&!p.played&&!p.shield));
  host('lobby');host('warmup');
  E.act(r,a,{t:'pickPoll',n:first,v:1});assert.equal(view().card.count,0);
  act(b,'pickPoll',0);E.tick(r,r.end);
  assert.deepEqual(view().card.teams.map(a=>a.length),[1,0]);
  host('lobby');host('warmup');host('showPoll');
  assert.deepEqual(view().card.teams.map(a=>a.length),[0,0]);
});

test('party extras require one finished game, manual host action and never alter points',()=>{
 const {r,host,act,view}=table('taboo',4);
 host('party',true);host('mode','bar');assert(!view().party);assert.equal(r.mode,'fun');
 host('start');const [a,b]=r.g.ids;act(a,'catch',{id:b,k:0});
 E.tick(r,r.end);assert.equal(r.ph,'result');assert.equal(view().heirs,0);
 const points=r.P.map(p=>p.score),guest=r.P[1].id;
 host('reward');act(guest,'party',true);assert(!view().party);assert(!view().reward);
 host('party',true);act(guest,'reward');assert(!view().reward);
 host('reward');const reward=view().reward;assert(reward.what&&reward.who);
 host('reward');assert.deepEqual(view(guest).reward,reward);assert.deepEqual(r.P.map(p=>p.score),points);
 host('lobby');host('mode','bar');r.completed=3;host('start');assert.equal(r.ph,'pair');
 host('lobby');host('party',false);assert.equal(r.mode,'fun');assert(!view().party);
 host('start');assert.equal(r.ph,'chat');assert(!view().reward);
});

test('the one-minute guard and the personal preference carry over when games change',()=>{
 const {r,host,act,view}=table('taboo',2);
 const [x,y]=r.P.map(p=>p.id);
 enableParty({r,host});host('mode','bar');host('start');act(y,'catch',{id:x,k:0});
 assert.equal(view(x).tick[0].k,1);
 act(y,'dry',true);
 host('lobby');host('game','bomb');host('start');
 E.tick(r,r.end);r.g.hold=x;E.tick(r,r.end);
 assert.equal(view(x).tick[0].kind,'mission');
 assert.equal(view(x).tick[0].k,0);
 assert(view(y).me.dry);
 host('lobby');host('game','taboo');host('start');
 r.P[0].lastOffer=Date.now()-61000;
 act(y,'catch',{id:x,k:0});
 assert.equal(view(x).tick[0].k,1);
});

test('the 32 warm-up questions do not repeat and stale controls cannot interrupt the next one',()=>{
 const {r,host,act,view}=table('dice',2);
 enableParty({r,host});host('mode','bar');host('warmup');const seen=new Set();
 for(let i=0;i<32;i++){
   const old=r.turnNo;assert.equal(r.ph,'card');assert.equal(view().card.options.length,2);
   seen.add(view().card.q);host('pickPoll',0);act(r.P[1].id,'pickPoll',0);
   assert.equal(view().card.teams[0].length,2);
   if(i<31)host('another');
   E.act(r,r.host,{t:'lobby',n:old});assert.equal(r.ph,'card');
 }
 assert.equal(seen.size,32);assert.equal(r.completed,0);
 host('lobby');host('start');assert.equal(r.ph,'dice');
});

function solo(game){
 const t=E.practice('คนเล่น',game);
 return {...t,send:(type,v)=>t.play({t:type,v,n:t.read().no})};
}

test('practice keeps the human and bot identities across games, no room code',()=>{
 const t=solo('poker'),ids=()=>t.read().P.map(p=>p.id),roster=ids();
 assert.equal(t.read().code,'');assert.equal(t.read().mode,'fun');assert.equal(roster.length,12);
 t.send('game','dice');assert.equal(ids().length,8);t.send('size',12);assert.equal(ids().length,8);
 t.send('game','wolf');assert.deepEqual(ids(),roster);
 t.send('game','taboo');t.send('size',2);t.send('start');t.send('advance');t.send('party',true);t.send('lobby');t.send('mode','bar');t.send('start');t.send('slip');
 const card=t.read().tick.find(x=>x.id===roster[0]);assert.equal(card.k,1);
 t.send('pass',card.event);assert.equal(t.read().tick[0].kind,'mission');
 t.send('drank',card.event);assert.ok(!t.read().tick);
 t.send('slip');assert.equal(t.read().tick[0].kind,'mission');
 t.send('advance');assert.equal(t.read().ph,'result');
 const pts=t.read().P.map(p=>p.s);assert.ok(pts.some(x=>x>0));
 t.send('lobby');t.send('game','wolf');assert.equal(ids().length,6);
 assert.deepEqual(t.read().P.slice(0,2).map(p=>p.s),pts);
 assert.ok(solo('wolf').read().P.every(p=>p.s===0));
});

test('practice: bots vote privately and the sample deck is independent',()=>{
 const t=solo('taboo'),draw=E.missionPreview();
 for(const [duo,count] of [[false,36],[true,16]]){
   assert.equal(new Set(Array.from({length:count},()=>draw(duo))).size,count);
 }
 t.send('warmup');const now=Date.now();t.step(now);t.step(now+3500);
 assert.equal(t.read().card.count,11);assert.ok(!t.read().card.teams);
 t.send('pickPoll',1);assert.equal(t.read().card.teams.flat().length,12);
 t.send('lobby');t.send('start');t.send('advance');t.send('party',true);t.send('lobby');t.send('mode','bar');t.send('dry',true);t.send('start');t.send('advance');t.send('slip');
 assert.equal(t.read().tick.find(p=>p.id===t.read().me.id).kind,'mission');
});

test('bot practice can finish all eight games with a single human',ctx=>{
 let time=Date.now();ctx.mock.method(Date,'now',()=>time);
 for(const game of Object.keys(E.GAMES)){
  const t=solo(game);
  t.send('start');
  let now=Date.now();
  for(let i=0;i<1200;i++){
   const v=t.read();
   if(v.ph==='result')break;
   if(v.ph==='chat'){t.send('slip');t.send('advance')}
   else if(v.todo){const a=E.bot(v);if(a)t.play(a)}
   else if(['pair','show','boom','open','dayend','arm'].includes(v.ph))t.send('advance');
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
