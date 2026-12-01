'use strict';
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
global.window=global;global.THREE=require('../assets/vendor/three.min.js');
const canvas=()=>new Proxy({}, {get:(_,k)=>k==='createImageData'||k==='getImageData'?((w,h)=>({data:new Uint8ClampedArray((w||1)*(h||1)*4)})):k==='measureText'?()=>({width:10}):/^create(Linear|Radial)Gradient$|^createPattern$/.test(k)?()=>({addColorStop(){}}):()=>{}});
global.document={createElement:()=>({getContext:canvas})};
global.FreeWalkCore=require('../adventure/free-walk/free-walk-core.js');
for(const p of ['gloryland-map.js','story/story-sets.js','free-walk/free-walk-look.js','free-walk/free-walk-sets.js','free-walk/free-walk-town.js'])require('../adventure/'+p);
window.FreeWalkLook.attach=()=>null;
const renderer={capabilities:{getMaxAnisotropy:()=>1,isWebGL2:true}};
const shell='Midnight Fair bumper car colored shells',kit='Midnight Fair bumper car trim and power shoes';
const matrices=m=>Array.from(m.instanceMatrix.array);
const part=(m,i)=>{const a=m.instanceMatrix.array,j=i*16;return [a[j+12],a[j+13],a[j+14]];};
const near={position:new THREE.Vector3(235,3,7)},far={position:new THREE.Vector3(-60,3,-75)};
const night=FreeWalkTown.build({renderer,quality:'low',time:'night',lang:'en',defer:true,continuousTraffic:false});
try{
  const s=night.scene.getObjectByName(shell),k=night.scene.getObjectByName(kit);
  const deck=night.scene.getObjectByName('Midnight Fair bumper pavilion deck and safety fence');
  assert.ok(deck?.userData.fwSolid||deck?.userData.tileOf===deck?.name, 'deck/fence are actual physical surfaces');
  assert.ok(!s.userData.fwSolid&&!k.userData.fwSolid,'moving cars never enter the one-time terrain bake');
  assert.equal(s.count,7);
  assert.equal(k.count,7);
  assert.equal(new Set(Array.from({length:7},(_,i)=>[...s.instanceColor.array.slice(i*3,i*3+3)].join(':'))).size,7);
  assert.ok((s.geometry.attributes.position.count+k.geometry.attributes.position.count)*7/3<6500,'mobile instance triangle budget');
  const at=night.map.layout.fairAttractions.find(o=>o.id==='bumper-cars');
  assert.equal(at.playability,'decorative');
  const grid=night.grid,S=night.S;
  const route=at.path.flatMap(([x,z],i)=>i?Array.from({length:31},(_,j)=>[(at.path[i-1][0]+(x-at.path[i-1][0])*j/30)*S,(at.path[i-1][1]+(z-at.path[i-1][1])*j/30)*S]):[]);
  assert.ok(route.every(([x,z])=>grid.allowed(x,z)),'full public approach stays connected');
  assert.ok(!grid.allowed(80.20*S,.56*S),'closed deck cannot be entered from the stair');
  assert.ok(Math.abs(grid.top(78.5*S,-1.2*S)-(.40+.155)*S)<.018,'deck collision uses raised floor, not overhead roof');
  const original=matrices(s),starts=Array.from({length:s.count},(_,i)=>part(s,i));
  let spacing=Infinity,speed=0,travel=Array(s.count).fill(0),prev=starts;
  for(let f=0;f<1600;f++){
    night.map.update(1/60,near);
    const now=starts.map((_,i)=>part(s,i));
    for(const [i,[x,y,z]] of now.entries()){
      assert.ok(Math.abs(x-78.5)<2.53&&Math.abs(z+1.2)<1.40&&Math.abs(y-.555)<1e-5,'stay physically over the fixed deck');
      const ds=Math.hypot(x-prev[i][0],z-prev[i][2]);speed=Math.max(speed,ds*60*S);travel[i]+=ds*S;
      for(let j=i+1;j<now.length;j++)spacing=Math.min(spacing,Math.hypot(x-now[j][0],z-now[j][2]));
    }
    prev=now;
  }
  assert.notDeepEqual(matrices(s),original);
  assert.ok(travel.every(x=>x>10),'every unique car visibly moves over the sample');
  assert.ok(spacing>.87&&speed<4.5,`no car intersections/teleports: ${spacing.toFixed(3)} / ${speed.toFixed(3)}`);
  night.map.update(1/60,far);assert.ok(!s.visible&&!k.visible,'skip the two moving draw batches across town');
  night.map.update(1/60,near);assert.ok(s.visible&&k.visible);
  console.log('bumper movement:',travel.map(v=>Math.round(v)), 'minimum separation',Math.round(3*spacing*100)/100,'m');
}finally{night.destroy();}
for(const time of ['morning','day','evening']){
const day=GlorylandMap.build(new THREE.Scene(),{walk:true,curb:.05,scale:3,time,quality:'low'});
try{
  const m=day.group.getObjectByName(shell),before=matrices(m);
  for(let i=0;i<200;i++)day.update(1/60,near);
  assert.notDeepEqual(matrices(m),before,'display cars animate during '+time);
}finally{day.dispose();}
}
const over=GlorylandMap.build(new THREE.Scene(),{time:'night',quality:'low'});
const A=over.meshes.solid.geometry.attributes.position.array;
assert.ok(!over.group.getObjectByName(shell));
console.log('overhead solid sha',createHash('sha256').update(A).digest('hex'));
over.dispose();
