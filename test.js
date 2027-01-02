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
