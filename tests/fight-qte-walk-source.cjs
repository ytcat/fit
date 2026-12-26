'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline';
const THREE=require(path.join(root,'assets/vendor/three.min.js'));
const env={window:{},THREE,console,TrainingArena:class{}};
vm.runInNewContext(fs.readFileSync(path.join(root,'boxing-fight.js'),'utf8'),env);
vm.runInNewContext(fs.readFileSync(path.join(root,'fight-arena.js'),'utf8'),env);
const {BoxingFight,FightArena}=env.window;
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
function fixture(){
 const m=new BoxingFight({seed:47,preset:'six',standaloneFight:true});m.longBurst=true;m.setPlayer('lion');m.decide=()=>{};m.advance(3.01);m.fighters.rabbit.condition=15;
 const view=Object.assign(Object.create(FightArena.prototype),{fastLab:true,match:m,cast:new THREE.Group(),engine:{camera:new THREE.PerspectiveCamera()},coaches:{lion:{root:new THREE.Group()},rabbit:{root:new THREE.Group()}},travelLast:m.time});
 view.coaches.lion.root.position.copy(V(0,0,-.875));view.coaches.rabbit.root.position.copy(V(0,0,.875));view.ringTravel();
 const start=view.controlTravel.positions.lion.clone();
 const tick=n=>{for(let i=0;i<n;i++){m.advance(1/60);view.ringTravel();}};
 const begin=()=>{assert.equal(m.requestFinisher('lion'),true);assert.equal(m.finisherChallenge?.standalone,true);};
 const tap=()=>{assert.equal(view.setScreenWalk(1),true);assert.equal(view.setScreenWalk(0),true);};
 return {m,view,tick,begin,tap,start,delta:()=>view.controlTravel.positions.lion.distanceTo(start)};
}
for(const scenario of ['released-during','pending-before','ordinary','still-held']){
 const f=fixture(),{m,view,tick,begin,tap}=f;
 if(scenario==='ordinary'){tap();tick(30);assert.ok(f.delta()>.25);}
 else{
  if(scenario==='pending-before')tap();
  begin();
  if(scenario==='released-during')tap();
  if(scenario==='still-held')view.setScreenWalk(1);
  tick(12);assert.ok(f.delta()<1e-8);assert.ok(m.finisherChallenge);const pending=view.screenStep;
  assert.equal(m.acceptFinisherInput('lion','hook'),true);assert.equal(m.finisherChallenge,null);tick(30);
  if(scenario==='still-held')assert.ok(f.delta()>.25);
  else if(baseline){assert.equal(pending,1);assert.ok(f.delta()>.25);}
  else{assert.equal(pending,0);assert.ok(f.delta()<1e-8);assert.equal(view.screenWalk,0);assert.equal(m.phase,'round');assert.equal(m.result,null);}
  console.log(scenario,{pending,deltaAfterChallenge:f.delta()});
  if(scenario==='released-during'&&!baseline){tap();tick(30);assert.ok(f.delta()>.25,'fresh tap after QTE is responsive'); console.log('fresh tap delta',f.delta());}
 }
}
console.log(baseline?'REPRODUCED standalone frozen-QTE stale step':'PASS standalone QTE drops unstarted taps; preserves true holds and responsive fresh steps');

