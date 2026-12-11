const fs=require('fs'),assert=require('node:assert/strict');global.window=global;eval(fs.readFileSync('boxing-fight.js','utf8'));
const rear=x=>['cross','rear_hook','rear_uppercut'].includes(x.move);
const patterns=new Set(),lengths=[],bands=new Set();let trials=0;
for(const [gap,band] of [[1.50,'inside'],[1.70,'middle'],[2.12,'outside']])for(let seed=0;seed<100;seed++){
 const m=new BoxingFight({seed,preset:'title'}),a='lion',b='rabbit';
 m.setPlayer(a);m.phase='round';m.longBurst=true;m.punchTimeScale=.88;m.fighters[b].next=Infinity;m.manualGap=gap;
 let before=null;
 for(let pass=0;pass<2;pass++){
  const start=m.eventId;m.fighters[a].burst.charge=1;m.fighters[a].stamina=1;
  assert.ok(m.burstState(a).total===6&&m.requestBurst(a));let s=-1,t=-1;const attacks=new Map();
  for(let i=0;i<220;i++){m.advance(1/60);const u=m.fighters[a].action;
   if(u?.attack){if(s<0)s=m.time;attacks.set(u.id,u);}
   else if(u?.burstRecover){t=m.time;assert.ok(m.fighters[a].burst.open-m.time>.69);break;}
  }
  assert.equal(m.fighters[a].burst.used,pass+1);assert.equal(attacks.size,6);
  assert.deepEqual([...attacks.values()].map(rear),[false,true,false,true,false,true]);
  const events=m.events.filter(e=>e.id>start);
  assert.equal(events.filter(e=>e.type==='burst-start').length,1);assert.equal(events.filter(e=>e.type==='burst-end').length,1);
  const event=events.find(e=>e.type==='burst-start');assert.equal(event.band,band);assert.notEqual(event.pattern,before);
  assert.ok(t>s);patterns.add(event.pattern);bands.add(event.band);before=event.pattern;lengths.push(t-s);trials++;
  for(let i=0;i<50;i++)m.advance(1/60);
 }
}
assert.equal(patterns.size,9);assert.equal(bands.size,3);
console.log({trials,patterns:[...patterns].sort(),roundSeconds:[Math.min(...lengths),Math.max(...lengths)]});
