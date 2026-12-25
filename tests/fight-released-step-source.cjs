'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const base=path.resolve(process.argv[2]||'.'),source=process.argv[3]||path.join(base,'fight-arena.js');
const expected=process.argv[4]==='baseline';
global.THREE=require(path.join(base,'assets/vendor/three.min.js'));global.window=global;global.TrainingArena=class{};
for(const f of ['boxing-fight.js','boxing-input.js'])vm.runInThisContext(fs.readFileSync(path.join(base,f),'utf8'),{filename:f});
vm.runInThisContext(fs.readFileSync(source,'utf8'),{filename:source});
const V=(x=0,z=0)=>new THREE.Vector3(x,0,z);
function fixture(actor='lion',fastLab=true){
 const m=new BoxingFight({seed:21,preset:'six',standaloneFight:fastLab});m.setPlayer(actor);m.decide=()=>{};while(m.phase==='intro')m.advance(.05);
 const b=Object.create(FightArena.prototype),cam=new THREE.PerspectiveCamera();cam.position.set(0,2.7,6);cam.lookAt(0,1.3,0);cam.updateMatrixWorld(true);
 b.engine={camera:cam};b.cast=new THREE.Group();b.cast.updateMatrixWorld(true);b.fastLab=fastLab;
 b.coaches={lion:{root:{position:V(-.36,-.78)}},rabbit:{root:{position:V(.36,.78)}}};b.match=m;b.manualRingTravel(0);
 const home=b.controlTravel.positions[actor].clone();const tick=()=>{m.advance(1/60);b.manualRingTravel(1/60);};
 const ticks=n=>{for(let i=0;i<n;i++)tick();};
 const position=()=>b.controlTravel.positions[actor].clone();
 const snap=()=>({move:m.fighters[actor].action?.input||m.fighters[actor].action?.move||null,attack:!!m.fighters[actor].action?.attack,step:b.screenStep||0,walk:b.screenWalk||0,gap:b.controlTravel.positions.lion.distanceTo(b.controlTravel.positions.rabbit),x:position().x-home.x,dist:home.distanceTo(position()),time:m.time,thrown:m.totals[actor].thrown});
 return {b,m,actor,home,tick,ticks,snap};
}
const retired=Object.create(FightArena.prototype);retired.fastLab=true;retired.screenWalk=1;
assert.equal(retired.setScreenWalk(0),true);assert.equal(retired.screenWalk,0,'late release after retirement remains harmless');
const rows=[];
for(const actor of ['lion','rabbit'])for(const sign of [-1,1])for(const kind of ['attack','burst','press-before-attack','keyboard']){
 const q=fixture(actor),{m,b,ticks,snap}=q;const pre=kind==='press-before-attack';
 if(pre)assert(b.setScreenWalk(sign));
 if(kind==='burst'){m.fighters[actor].burst.charge=1;assert(m.requestBurst(actor));ticks(1);}else assert(m.requestPlayerMove({move:'jab',input:'jab',duration:.64}));
 assert(m.fighters[actor].action.attack);if(!pre)assert(b.setScreenWalk(sign,kind==='keyboard'));
 ticks(3);if(kind!=='keyboard')b.setScreenWalk(0);const released=snap();
 assert(released.attack&&released.dist<1e-9);assert.equal(released.walk,0);
 ticks(300);const after=snap();rows.push({actor,sign,kind,released,after});
 assert.equal(after.x*sign>0.2,expected,`${actor} ${sign} ${kind}: a released/old tap may not move after current attack/Burst`);
 assert(after.gap>=1.3-1e-9);
}
for(const actor of ['lion','rabbit'])for(const sign of [-1,1]){
 const idle=fixture(actor),{b,ticks,snap}=idle;assert(b.setScreenWalk(sign));b.setScreenWalk(0);ticks(60);const normal=snap();assert(normal.x*sign>.25&&normal.x*sign<.35,'an idle quick tap must still produce exactly one step');
 const held=fixture(actor),m=held.m;assert(m.requestPlayerMove({move:'jab',input:'jab',duration:.64}));assert(held.b.setScreenWalk(sign));held.ticks(120);const walking=held.snap();assert(walking.x*sign>.25,'direction still held when the attack ends must move');held.b.setScreenWalk(0);held.ticks(60);const stopped=held.snap();held.ticks(60);assert.deepEqual(held.snap().x,stopped.x,'release stops repeat');
 const legacy=fixture(actor,false);assert(legacy.m.requestPlayerMove({move:'jab',input:'jab',duration:.64}));assert(legacy.b.setScreenWalk(sign));legacy.ticks(3);legacy.b.setScreenWalk(0);legacy.ticks(120);assert(legacy.snap().x*sign>.25,'non-standalone/legacy untouched');
 rows.push({actor,sign,kind:'idle/held/legacy',normal,walking,stopped,legacy:legacy.snap()});
}
console.log(JSON.stringify(rows));console.log(expected?'REPRODUCED standalone released tap moves after attack/Burst':'PASS standalone released steps cancelled during attack/Burst, idle quick tap and genuinely held movement preserved; legacy unaffected');
