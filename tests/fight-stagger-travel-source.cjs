'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const base=path.resolve(process.argv[2]||'.'),source=process.argv[3]||path.join(base,'fight-arena.js'),baseline=process.argv[4]==='baseline';
global.THREE=require(path.join(base,'assets/vendor/three.min.js'));global.window=global;global.TrainingArena=class{};
for(const f of ['boxing-fight.js','boxing-input.js'])vm.runInThisContext(fs.readFileSync(path.join(base,f),'utf8'),{filename:f});
vm.runInThisContext(fs.readFileSync(source,'utf8'),{filename:source});
const own=(a)=>a==='lion'?'rabbit':'lion',V=(x,z)=>new THREE.Vector3(x,0,z);
function fixture(you='lion',fastLab=true,wide=false){
 const m=new BoxingFight({seed:21,preset:'six',standaloneFight:fastLab});m.setPlayer(you);m.decide=()=>{};while(m.phase==='intro')m.advance(.05);m.shortBout=fastLab;m.longBurst=fastLab;
 const b=Object.create(FightArena.prototype),cam=new THREE.PerspectiveCamera();cam.position.set(0,2.7,6);cam.lookAt(0,1.3,0);cam.updateMatrixWorld(true);
 b.engine={camera:cam};b.cast=new THREE.Group();b.cast.updateMatrixWorld(true);b.fastLab=fastLab;
 b.coaches={lion:{root:{position:wide?V(-.60,-.90):V(-.36,-.78)}},rabbit:{root:{position:wide?V(.60,.90):V(.36,.78)}}};b.match=m;b.manualRingTravel(0);
 const pos=a=>b.controlTravel.positions[a].clone(),tick=()=>{m.advance(1/60);b.manualRingTravel(1/60);},ticks=n=>{for(let i=0;i<n;i++)tick();};
 const stagger=victim=>{
  const attacker=own(victim),f=m.fighters[attacker];f.action=null;f.burst.charge=1;
  assert(m.requestBurst(attacker));
  for(let i=0;i<3;i++){
   f.action=null;assert(m.burstStep(attacker));const a=f.action;assert(a?.attack&&a.burst);
   const e=m.contact({actor:attacker,action:a.id,part:'head',speed:1});assert(e?.legal&&!e.blocked);
  }
  assert.equal(m.events.filter(e=>e.type==='burst-stagger'&&e.receiver===victim).length,1);
  assert.equal(m.fighters[victim].dazedUntil,m.time+BoxingFight.burst.staggerTime);
  assert(!m.fighters[victim].pendingDown&&!m.fighters[victim].down&&!m.result&&m.phase==='round');
  return m.fighters[victim].dazedUntil;
 };
 return {b,m,pos,ticks,tick,stagger};
}
const rows=[];
for(const you of ['lion','rabbit'])for(const sign of [-1,1]){
 for(const kind of ['tap','held','midstep']){
  const q=fixture(you),{b,m,pos,ticks,stagger}=q,foe=own(you);
  if(kind==='midstep'){assert(b.setScreenWalk(sign));ticks(6);assert(b.controlTravel.steps[you]);b.setScreenWalk(0);}
  const deadline=stagger(you),start=pos(you),health=m.fighters[you].condition;
  assert(!m.requestPlayerMove({move:'jab',input:'jab',duration:.64}),'existing model already refuses punches during daze');
  if(kind!=='midstep'){assert(b.setScreenWalk(sign));if(kind==='tap')b.setScreenWalk(0);}
  ticks(30);assert(m.time<deadline);const during=start.distanceTo(pos(you));
  assert.equal(during>1e-6,baseline,`${you} ${sign} ${kind}: dazed travel`);
  assert.equal(m.fighters[you].condition,health);assert(!m.result&&m.phase==='round');
  if(!baseline){assert.equal(b.screenStep,0);assert(!b.controlTravel.steps[you]);}
  ticks(60);const after=start.distanceTo(pos(you));
  if(!baseline){
   if(kind==='held')assert(after>.1,'genuinely held direction resumes after the existing recovery boundary');
   else assert(after<1e-8,'released or interrupted step does not resume after recovery');
  }
  b.setScreenWalk(0);rows.push({you,sign,kind,during,after,health,deadline});
 }
 const q=fixture(you,true,true),{m,b,pos,ticks,stagger}=q,foe=own(you);
 const deadline=stagger(foe),start=pos(foe);ticks(30);assert(m.time<deadline);
 const during=start.distanceTo(pos(foe));assert.equal(during>1e-6,baseline,'dazed opponent cannot autonomously travel during same model recovery');
 ticks(60);const after=start.distanceTo(pos(foe));assert(after>.1,'opponent approach works after recovery');rows.push({you,foe,kind:'rival',during,after});
 const legacy=fixture(you,false),startLegacy=legacy.pos(you);legacy.stagger(you);legacy.b.setScreenWalk(sign);legacy.b.setScreenWalk(0);legacy.ticks(30);assert(legacy.pos(you).distanceTo(startLegacy)>.1,'legacy/non-standalone untouched');
 const idle=fixture(you),startIdle=idle.pos(you);idle.b.setScreenWalk(sign);idle.b.setScreenWalk(0);idle.ticks(60);assert(idle.pos(you).distanceTo(startIdle)>.1,'ordinary quick tap retained');
}
const retired=Object.create(FightArena.prototype);retired.fastLab=true;retired.screenWalk=1;assert.equal(retired.setScreenWalk(0),true);assert.equal(retired.screenWalk,0);
console.log(JSON.stringify(rows));console.log(baseline?'REPRODUCED legal three-contact stagger rejects punches but still allows manual and AI travel':'PASS standalone actual Burst stagger halts both fighters; held direction resumes only after recovery, no stale released step, idle/legacy untouched');
