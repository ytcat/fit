'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
global.THREE=require('../assets/vendor/three.min.js');global.window=global;
global.document={createElement:()=>({getContext:()=>new Proxy({},{get:(_,k)=>k==='createImageData'?((w,h)=>({data:new Uint8ClampedArray(w*h*4)})):()=>{}})})};
global.EQUIPMENT_SURFACES=JSON.parse(fs.readFileSync('assets/models/equipment-surfaces-r76.json'));
for(const f of ['boxing-routines.js','avatar-anatomy.js','avatar-detail.js','boxing-coach-v2.js','contact-response.js','training-arena.js','boxing-fight.js','fight-referee.js','fight-arena.js','super-punch-film.js','sunday-punch.js'])vm.runInThisContext(fs.readFileSync(f,'utf8'),{filename:f});
const data=JSON.parse(fs.readFileSync('assets/models/coach-surface-v2.json')),V=()=>new THREE.Vector3(),round=(n)=>Math.round(n*1000)/1000;
for(const [actor,dir] of [['lion',-1],['rabbit',1]]){
 const coach=new LionCoach(data,{species:'lion'}),e={coach,scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(38,.6,.1,100),animTime:0,fitCameraToModel(){}};
 e.demoModel=coach.root;e.scene.add(coach.root);const a=e.arena=new TrainingArena(e,data);
 e.fightOptions={seed:7,preset:'quick'};a.setTarget('fight');
 const v=a.fightView,m=v.match;
 m.phase='round';m.time=4;v.pose();
 const rig=v.coaches[actor],before=rig.joints.hips.getWorldPosition(V()).y;
 Object.assign(m.fighters[actor],{condition:44,pendingDown:true,reaction:{time:4,part:'head',severity:1,side:dir,move:'cross'}});
 v.step();assert.equal(m.phase,'count');assert.equal(m.downActor,actor);assert.equal(m.storyFinale,undefined);
 let min=Infinity,maxStraddle=0,early=null,rest=null;
 for(let i=0;i<=222;i+=6){
  m.phaseTime=i/60;m.time=4+1/60+i/60;v.pose();
  {
   const low=SundayPunch.skinLowest(rig,1);min=Math.min(min,low);
   const local=(n)=>rig.point(rig.joints[n]);
   const bend=side=>local('thigh'+side).sub(local('knee'+side)).angleTo(local('foot'+side).sub(local('knee'+side)));
   maxStraddle=Math.max(maxStraddle,Math.abs(bend('L')-bend('R')));
   if(i===18)early={before,hip:rig.joints.hips.getWorldPosition(V()).y,pitch:rig.root.rotation.x,roll:rig.root.rotation.z};
   if(i===60)rest={low,head:rig.joints.head.getWorldPosition(V()).y,gloveGap:local('handL').distanceTo(local('handR'))};
  }
 }
 m.phaseTime=m.knockdownSeconds-1/120;v.step();
 assert.ok(early&&early.hip<before-.095&&Math.abs(early.roll)>.018,JSON.stringify(early));
 assert.ok(maxStraddle>.14,'asymmetric knees '+maxStraddle);
 assert.ok(min>-.018,'maximum ground penetration must stay below 18 mm: '+min);
 assert.ok(rest.low<.045&&rest.head<.60&&rest.gloveGap>.78,JSON.stringify(rest));
 assert.equal(m.phase,'round','normal count still permits recovery');
 assert.equal(m.fighters[actor].down,0);
 assert.equal(m.result,null,'normal knockdown does not assign a scripted result');
 console.log(actor,{early:Object.fromEntries(Object.entries(early).map(([k,v])=>[k,round(v)])),minimum:round(min),rest:round(rest.low),knees:round(maxStraddle)});
 a.setTarget('none');
}
console.log('PASS actual rig knee buckle, staggered limbs, skin clears floor and normal count recovers for lion and rabbit.');
