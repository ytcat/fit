'use strict';
const assert=require('node:assert/strict');
global.THREE=require('../../assets/vendor/three.min.js');
global.window=global;global.location={search:''};
Object.defineProperty(globalThis,'navigator',{value:{deviceMemory:2},configurable:true});
const context=()=>new Proxy({}, {get:(_,k)=>k==='createImageData'||k==='getImageData'?((w,h)=>({data:new Uint8ClampedArray((w||1)*(h||1)*4)})):k==='measureText'?()=>({width:14}):/^create(Linear|Radial)Gradient$/.test(k)?()=>({addColorStop(){}}):()=>{}});
global.document={createElement:()=>({getContext:context})};
global.FreeWalkCore=require('../../adventure/free-walk/free-walk-core.js');
global.ArenaSets=require('../../arena-sets.js');
require('../../adventure/gloryland-map.js');require('../../adventure/free-walk/free-walk-town.js');
for(const time of ['morning','night']){
 const t=FreeWalkTown.build({renderer:{domElement:{height:852},capabilities:{getMaxAnisotropy:()=>1}},time,quality:'low',defer:true,continuousTraffic:false});
 const {grid:g,map,S}=t,{blockY,landY,sidewalkCrossings}=map.layout;
 const houses=map.layout.blocks.filter(b=>b.district==='suburb').flatMap(b=>b.frontPaths||[]);
 let housePaths=0;
 assert.ok(houses.length>=10,'the inhabited northern residential blocks should have authored front approaches');
 for(const {a,b} of houses){
   const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
   assert.ok(len>.18&&len<1.5,'paving links a real front to the sidewalk without crossing a lawn');
   // Stop one clearance cell before the closed facade just as the avatar
   // would, rather than asking collision to enter a non-interactive house.
   const last=Math.max(0,1-.52/len);
   const pts=Array.from({length:7},(_,i)=>a.map((v,k)=>(v+(b[k]-v)*last*i/6)*S));
   const clear=pts.every(([x,z])=>g.allowed(x,z)&&Math.abs(g.height(x,z)-blockY*S)<.05);
   if(clear)housePaths++;
 }
 assert.equal(housePaths,houses.length,`front routes must stay level and passable up to wall clearance; ${time}`);
 console.log(`${time}: ${housePaths}/${houses.length} house approaches`);
 const links=sidewalkCrossings.filter(c=>c.coastLink||c.oldTownMarketLink);
 assert.deepEqual(links.map(c=>c.ends.map(e=>e.district)),[...Array.from({length:3},()=>['neon','seafront']),['oldtown','market']]);
 for(const c of links){
  assert.ok(c.marked,'usable lines and ramps at '+c.center);
  const [a,b]=c.ends.map(e=>e.walk.map(v=>v*S));
  const len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(len/.052),ux=(b[0]-a[0])/len,uz=(b[1]-a[1])/len;
  for(const side of [-.30,0,.30])for(const forward of [true,false]){
   const offset=p=>[p[0]+side*uz,p[1]-side*ux], start=offset(forward?a:b),end=offset(forward?b:a);
   const s={x:start[0],z:start[1],dist:0},speed=60*len/n*(forward?1:-1),ys=[g.height(...start)];
   for(let i=0;i<n;i++){g.move(s,ux*speed,uz*speed,1/60,()=>false,'straight');ys.push(g.height(s.x,s.z));}
   const miss=Math.hypot(s.x-end[0],s.z-end[1]),jump=Math.max(...ys.slice(1).map((y,i)=>Math.abs(y-ys[i])));
   assert.ok(miss<.125&&jump<.125,`blocked/curb jump ${time} ${c.center}: ${miss}, ${jump}`);
   assert.ok(Math.min(...ys)<landY*S+.03&&Math.min(ys[0],ys.at(-1))>blockY*S-.07,'landings reach two pavement levels');
  }
  if(c.coastLink){
   for(const z of [25.18,26,26.80])for(const dx of [-.55,0,.55])
    assert.ok(Math.abs(g.height((c.coastLink+dx)*S,z*S)-landY*S)<.022,'refuge is flush throughout its actual entrance');
   assert.ok(g.height((c.coastLink+1.02)*S,26*S)>landY*S+.4,'planting median remains tall beside the cut');
  }
 }
 for(const [id,p] of Object.entries(t.targets))assert.ok(g.allowed(p.x,p.z),'existing target blocked: '+id);
 t.destroy();
}
console.log('PASS 4 linked district crossings, 48 traversals across morning and night, flush coastal refuges, existing targets');
