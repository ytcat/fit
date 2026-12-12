'use strict';
// Independent deterministic stress of root navigation; not a simulated render or a punch/contact test.
const fs=require('node:fs'),vm=require('node:vm');
global.THREE=require('../assets/vendor/three.min.js');global.window=global;global.TrainingArena=class{};
vm.runInThisContext(fs.readFileSync('fight-arena.js','utf8'));
const V=(x=0,z=0)=>new THREE.Vector3(x,0,z);
const planes=[[1,0,1.2],[-1,0,1.2],[0,1,1.2],[0,-1,1.2],[1,-1,.88]];
function test(yaw,turn,dt,player,mirror){
 const b=Object.create(FightArena.prototype),cam=new THREE.PerspectiveCamera();
 const camera=(a)=>{cam.position.set(6*Math.sin(a),2.7,6*Math.cos(a));cam.lookAt(0,1.3,0);cam.updateMatrixWorld(true)};
 b.engine={camera:cam};b.cast=new THREE.Group();b.cast.updateMatrixWorld(true);
 b.coaches={lion:{root:{position:V(0,-.86*mirror)}},rabbit:{root:{position:V(0,.88*mirror)}}};
 b.match={phase:'round',playerActor:player,fighters:{lion:{},rabbit:{}}};
 const foe=player==='lion'?'rabbit':'lion';
 let minimum=Infinity,maxPlane=-Infinity,when=null,allMoves=[],previous=null;
 const tick=()=>{const path=b.manualRingTravel(dt),pp=b.controlTravel.positions,a=pp[player],c=pp[foe];
  // Verify exact interpolated root positions are the ones returned to the full renderer.
  for(const k of [player,foe])if(path[k].from.clone().lerp(path[k].to,path[k].ease).distanceTo(pp[k])>1e-8)throw Error('root differs from painted path');
  const end=a.clone().sub(c),delta=previous&&end.clone().sub(previous);
  // Not just vertex checks: follow the continuous relative segment between ticks.
  const swept=delta&&delta.lengthSq()>1e-14?previous.clone().addScaledVector(delta,Math.max(0,Math.min(1,-previous.dot(delta)/delta.lengthSq()))):end;
  const d=Math.min(end.length(),swept.length());previous=end;
  if(d<minimum){minimum=d;when=[a.toArray(),c.toArray()];}
  for(const p of [a,c])for(const [x,z,bound] of planes)maxPlane=Math.max(maxPlane,x*p.x+z*p.z-bound);
 };
 camera(yaw);tick();
 for(let stage=0;stage<4;stage++){
  const sign=stage%2===0?1:-1;camera(yaw+(stage>0?turn:0));const axis=b.screenAxis(1);
  const position=()=>b.controlTravel.positions[player].dot(axis);
  let start=position();b.setScreenWalk(sign);
  for(let n=0;n<Math.ceil((stage%2?2.45:1.55)/dt);n++)tick();
  allMoves.push(sign*(position()-start));
  b.setScreenWalk(0);
  for(let n=0;n<Math.ceil(.55/dt);n++)tick();
 }
 return {yaw:+yaw.toFixed(5),turn,dt,player,mirror,minimum,maxPlane,when,allMoves};
}
let cases=[];
for(const dt of [.016667,.033333,.05])for(const player of ['lion','rabbit'])for(const mirror of [-1,1])for(let i=0;i<32;i++)for(const turn of [-.7,-.24,0,.24,.70]){
 const yaw=-Math.PI+2*Math.PI*i/32;
 cases.push(test(yaw,turn,dt,player,mirror));
}
const bad=cases.filter(x=>x.minimum<1.30-1e-8||x.maxPlane>1e-8).sort((a,b)=>a.minimum-b.minimum);
const accepted={n:cases.length,bad:bad.length,minSweptGap:Math.min(...cases.map(v=>v.minimum)),worstBoundary:Math.max(...cases.map(x=>x.maxPlane))};
if(bad.length)throw Error(JSON.stringify({...accepted,worstCases:bad.slice(0,5)},null,2));
console.log('PASS both species and opposite corners with separately timed held/reversed steps, all five planes and continuous 1.30m gap',JSON.stringify(accepted));
