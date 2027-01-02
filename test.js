'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('./engine.js');

function table(game, n=12) {
  const r=E.newRoom('1234',game);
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
  host('king');assert.equal(r.ph,'king');assert(!r.g.hits[r.g.king]);
});

const settle=(r,limit=4000)=>{let i=0;while(r.ph!=='result'&&r.ph!=='lobby'){assert(++i<limit,'stuck in '+r.ph);let moved=false;
  for(const p of r.P){const a=E.bot(E.view(r,p.id));if(a&&!(r.ph==='tb'&&i%7===0)){E.act(r,p.id,a);moved=true}}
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

test('taboo: guessers never receive the card, rivals can call a foul, two players share a goal',()=>{
  const {r,view,act,host}=table('taboo',6);host('start');
  const d=r.g.desc,mate=r.g.teams[0].find(i=>i!==d),foe=r.g.teams[1][0];
  act(d,'ok');assert.equal(r.ph,'tb');const c=r.g.card,end=r.end;
  assert.equal(view(d).word2.w,c.w);assert.equal(view(foe).word2.w,c.w);assert.equal(view(mate).word2,undefined);
  assert(!JSON.stringify(view(mate)).includes('"'+c.w+'"'));
  act(mate,'hit');act(mate,'foul');assert.equal(r.g.card,c);
  act(d,'hit');assert.deepEqual(r.g.pts,[1,0]);assert.equal(r.end,end);
  const old=r.turnNo;act(foe,'foul');E.act(r,foe,{t:'foul',n:old});assert.equal(r.g.log.length,2);assert.deepEqual(r.g.pts,[1,0]);
  E.tick(r,end);assert.equal(r.ph,'tbend');E.tick(r,r.end);assert.equal(r.g.teams[1].includes(r.g.desc),true);
  settle(r);assert.equal(r.ph,'result');
  for(const [hits,win] of [[3,true],[2,false]]){const t=table('taboo',2);t.host('start');const seen=new Set();
    while(t.r.ph!=='result'){seen.add(t.r.g.desc);t.act(t.r.g.desc,'ok');for(let i=0;i<hits;i++)t.act(t.r.g.desc,'hit');E.tick(t.r,t.r.end);E.tick(t.r,t.r.end)}
    assert.equal(seen.size,2);assert(t.r.P.every(p=>t.view(p.id).win===win&&p.score===(win?3:0)))}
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
