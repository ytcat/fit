const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
global.window=global;vm.runInThisContext(fs.readFileSync('boxing-fight.js','utf8'));
const start=short=>{const f=new BoxingFight({seed:42,preset:'six'});f.shortBout=short;f.setPlayer('lion');f.fighters.rabbit.next=Infinity;f.phase='round';return f;};
const tick=(f,n)=>{for(let i=0;i<n;i++)f.advance(1/60);};
function punch(f,move,part='head',actor='lion',speed=3){const a=f.attack(actor,move,'head');assert.ok(a);tick(f,Math.floor(a.duration*.44*60));const victim=f.fighters[actor==='lion'?'rabbit':'lion'],before=victim.condition;const c=f.contact({actor,action:a.id,part,speed});assert.ok(c);assert.equal(f.contact({actor,action:a.id,part,speed}),null);const damage=before-victim.condition;
 tick(f,Math.ceil(a.duration*.56*60)+4);return {damage,quality:c.quality};}
function run(short,style,cleanLimit=Infinity){
 const f=start(short),r=f.fighters.rabbit;let i=0,next=.7,clean=0;
 // Seeded elapsed-time script: observed outcomes alternate, with fair misses
 // and glove contacts. The recovery, stamina, phase and verdict code is real.
 const pattern=style==='mixed'?['jab','cross','hook','rear_uppercut']:['cross'];
 while(!f.result&&f.time<70){const a=f.fighters.lion.action;if(f.phase==='round'&&!a&&f.roundTime<18.8&&f.time>=next&&clean<cleanLimit){
   const q=pattern[i%pattern.length];if(i%7===0){const attack=f.attack('rabbit','jab','head');tick(f,20);if(f.phase==='round')f.contact({actor:'rabbit',action:attack.id,part:'glove',speed:3.8});}
   if(f.phase!=='round')continue;
   if(i%7===6){f.attack('lion',q,'head');tick(f,1);}else{
    const part=i%7===2?'glove':i%5===1?'body':'head';punch(f,q,part,'lion',3.8);if(part!=='glove')clean++;
   }
   next=f.time+.12;i++;
  }else tick(f,1);
 }
 assert.ok(f.result);return {winner:f.result.winner,method:f.result.method,round:f.round,active:Math.min(20,f.roundTime)+(f.round===2?20:0),clean:f.totals.lion.landed,blocked:f.totals.rabbit.blocked,remaining:r.condition};
}
const scores={oldClean:run(false,'mixed'),variety:run(true,'mixed'),repeat:run(true,'repeat'),decision:run(true,'mixed',3)};
const one=start(true),old=start(false);const jab=punch(one,'jab'),legacy=punch(old,'jab');assert.ok(jab.damage/jab.quality>legacy.damage/legacy.quality);
for(const part of ['glove','arm','shoulder'])assert.equal(punch(start(true),'cross',part).damage,0);
const varied=start(true),spammed=start(true),guarded=start(true),plain=start(true);
punch(varied,'jab');punch(spammed,'cross');
const mix=punch(varied,'cross'),repeat=punch(spammed,'cross');
assert.ok(mix.damage/mix.quality>repeat.damage/repeat.quality*1.4);
punch(guarded,'jab','glove','rabbit');tick(plain,52);
const counter=punch(guarded,'cross'),noCounter=punch(plain,'cross');
assert.ok(counter.damage/counter.quality>noCounter.damage/noCounter.quality*1.1,'a confirmed block rewards the next counter');
const stamina1=start(true),stamina2=start(false);stamina1.fighters.lion.stamina=stamina2.fighters.lion.stamina=.4;tick(stamina1,60);tick(stamina2,60);assert.ok(stamina1.fighters.lion.stamina>stamina2.fighters.lion.stamina);
assert.equal(scores.oldClean.method,'points');assert.equal(scores.variety.method,'KO');assert.equal(scores.variety.winner,'lion');
assert.ok(scores.repeat.method==='points'||scores.repeat.active>scores.variety.active+3);
assert.equal(scores.decision.method,'points');assert.equal(scores.decision.winner,'lion');assert.equal(scores.decision.round,2);
console.log('PASS 40s balance; regulated contact fixtures (not player hit-rate evidence).',scores);
