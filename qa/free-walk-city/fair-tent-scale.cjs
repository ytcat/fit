'use strict';
// Real Fair map + FreeWalk field and instanced animals; no WebGL contexts.
const assert=require('node:assert/strict');
global.THREE=require('../../assets/vendor/three.min.js');
global.window=global;global.location={search:''};
Object.defineProperty(globalThis,'navigator',{value:{deviceMemory:2},configurable:true});
const ctx=()=>new Proxy({}, {get:(_,k)=>k==='createImageData'||k==='getImageData'?((w,h)=>({data:new Uint8ClampedArray((w||1)*(h||1)*4)})):k==='measureText'?()=>({width:14}):/^create(Linear|Radial)Gradient$/.test(k)?()=>({addColorStop(){}}):()=>{}});
global.document={createElement:()=>({getContext:ctx})};
global.ArenaSets=require('../../arena-sets.js');
global.FreeWalkCore=require('../../adventure/free-walk/free-walk-core.js');
for(const file of ['gloryland-map.js','story/dog-walker.js','free-walk/venue-attendants.js','free-walk/free-walk-town.js'])require('../../adventure/'+file);
const renderer={domElement:{height:852},capabilities:{getMaxAnisotropy:()=>1}},run=time=>FreeWalkTown.build({renderer,time,quality:'low',defer:true});
const groups=scene=>scene.children.filter(o=>/^Fair (attendants|maze daytime attendant)$/.test(o.name));
const fs=require('node:fs'),vm=require('node:vm'),T=THREE;
for(const n of ['boxing-routines.js','boxing-footwear.js','boxing-coach-v2.js']) vm.runInThisContext(fs.readFileSync(n,'utf8'));
const c=new LionCoach(JSON.parse(fs.readFileSync('assets/models/coach-surface-v2.json')));
const lion=new T.Box3().setFromObject(c.root).getSize(new T.Vector3()).y;
assert.ok(lion>2.15&&lion<2.40);
for(const hour of ['day','night']){
 const town=run(hour);
 try{
  const {grid:g,S,map:{layout}}=town,{x,z,frontZ,clearW,clearH}=layout.fairTentEntrance;
  assert.ok(clearH*S>=lion+.60&&clearW*S>=1.85,`door ${clearW*S} x ${clearH*S}; lion ${lion}`);
  for(const offset of [-.55,0,.55]){
   const at={x:x*S+offset,z:frontZ*S+1.25,dist:0,walking:false};
   const to=z*S+.95,d=(to-at.z),steps=Math.ceil(Math.abs(d)/.04),h=g.height(at.x,at.z);
   for(let i=0;i<steps;i++){g.move(at,0,d*30/steps,1/30,town.blocked,'straight');assert.ok(Math.abs(g.height(at.x,at.z)-h)<.22,'level step clearance');}
   assert.ok(Math.abs(at.z-to)<.16,JSON.stringify({hour,offset,at,to,frontZ,plants:Object.fromEntries(Object.entries(layout.inst).map(([k,v])=>[k,(v.list||[]).filter(q=>Math.hypot(q.x-x,q.z-z)<2)]).filter(([,v])=>v.length)),cells:Array.from({length:20},(_,i)=>{const z=frontZ*S+1.25-i*.27,x=at.x;return [z,g.allowed(x,z),g.height(x,z),g.top(x,z),town.blocked(x,z)];})}));
   for(let i=0;i<steps;i++)g.move(at,0,-d*30/steps,1/30,town.blocked,'straight');
   assert.ok(Math.abs(at.z-(frontZ*S+1.25))<.18,'can walk out again');
  }
  const staff=groups(town.scene)[0].userData.anchors;
  assert.equal(staff.length,15);assert.ok(staff.every(a=>a.worldHeight/lion>=.89&&a.worldHeight/lion<=.98));
  console.log(hour, {lion,door:[clearW*S,clearH*S], adults:staff.map(a=>a.worldHeight)});
 } finally {town.destroy();}
}
