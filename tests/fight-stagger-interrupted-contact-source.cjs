'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=path.resolve(process.argv[2]||'boxing-fight.js'),baseline=process.argv[3]==='baseline';
global.window=global;vm.runInThisContext(fs.readFileSync(source,'utf8'),{filename:source});
const other=a=>a==='lion'?'rabbit':'lion';
const sample=(m,actor,a,part='head')=>m.contact({actor,action:a.id,part,speed:1});
function ready(you,standalone=true){const m=new BoxingFight({seed:21,preset:'six',standaloneFight:standalone});m.longBurst=standalone;m.shortBout=standalone;m.setPlayer(you);m.decide=()=>{};while(m.phase==='intro')m.advance(.05);return m;}
function earnStagger(m,victim,parts){const attacker=other(victim),f=m.fighters[attacker];f.action=null;f.burst.charge=1;assert(m.requestBurst(attacker));for(const part of parts){f.action=null;assert(m.burstStep(attacker));const a=f.action;assert(a?.attack&&a.burst);assert(sample(m,attacker,a,part));}const stagger=m.events.filter(e=>e.type==='burst-stagger'&&e.receiver===victim);return stagger.length>0;}
const rows=[];
for(const victim of ['lion','rabbit'])for(const mode of ['same-frame','later','after-daze','blocked-pattern','legacy']){
 const attacker=other(victim),m=ready(victim,mode!=='legacy');
 assert(m.requestPlayerMove({move:'uppercut',input:'uppercut',duration:.84}));const a=m.fighters[victim].action;assert(a.attack&&a.duration>.62);
 const stagger=earnStagger(m,victim,mode==='blocked-pattern'?['head','glove','head']:['head','body','head']);assert.equal(stagger,mode!=='blocked-pattern');
 const f=m.fighters[victim],op=m.fighters[attacker];if(stagger)assert(m.time<f.dazedUntil&&!f.pendingDown&&!f.down&&!m.result);
 const health=op.condition,landed=m.totals[victim].landed,charge=f.burst.charge,missed=m.totals[victim].missed;
 if(mode==='later'||mode==='legacy'||mode==='blocked-pattern')m.advance(1/60);
 if(mode==='after-daze'){while(m.time<f.dazedUntil)m.advance(1/60);assert.equal(f.action,a,'the original uppercut is still in flight after the daze deadline');}
 assert.equal(f.action,a);const hit=sample(m,victim,a);const reject=mode==='later'||mode==='after-daze';
 assert.equal(!!hit?.legal,!reject||baseline,mode);assert.equal(m.totals[victim].landed-landed,(!reject||baseline)?1:0);assert.equal(op.condition<health,!reject||baseline);
 const contactDamage=health-op.condition;
 // A rejected late sample does not score any event, contact stat, or hit charge.
 if(reject&&!baseline){assert(!a.recorded&&!m.seen.has(a.id));assert(f.burst.charge-charge<.1);assert(!m.events.some(e=>e.type==='contact'&&e.action===a.id));}
 if(stagger&&mode!=='same-frame'){
  while(m.time<f.dazedUntil||f.action===a)m.advance(1/60);
  assert(!f.action);assert.equal(m.totals[victim].missed-missed,Number(reject&&!baseline),'interrupted punch is counted exactly once as missed');assert(m.requestPlayerMove({move:'jab',input:'jab',duration:.64}));const fresh=f.action;assert(fresh!==a);const next=sample(m,victim,fresh);assert(next?.legal,'fresh punch after recovery must still score');
 }
 rows.push({victim,mode,hit:!!hit?.legal,landedDelta:hit?.legal?1:0,damage:contactDamage});
}
console.log(JSON.stringify(rows));console.log(baseline?'REPRODUCED interrupted punches still scoring after genuine standalone Burst daze':'PASS genuine standalone stagger interrupts later contact from the same punch; same-frame trade, blocked patterns, legacy rules and fresh recovered punch retained');
