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
const groups=scene=>scene.children.filter(o=>/^Fair (night attendants|maze daytime attendant)$/.test(o.name));
let compare=null,unattended=null;
require('../../adventure/free-walk/fair-arcade-entry.js');
for(const time of ['morning','day','evening','night']){
 const t=run(time),{grid:g, S, map}=t,b=FairArcadeEntry.points(t);
 console.log(time,JSON.stringify(b), 'maze',map.layout.fairMaze.entrance);
 assert.deepEqual(b.map(x=>x.game),['duck-targets','basket-toss','boxing-machine','high-striker'],'one authentic walkable entrance per game');
 const positions=[...Object.values(t.targets),...t.places.map(p=>p.spawn)].filter(Boolean);
 const maze=map.layout.fairMaze.entrance;
 positions.push({x:maze.x*S,z:maze.z*S});
 assert.ok(b.every(p=>positions.every(q=>Math.hypot(p.x-q.x,p.z-q.z)>.96+1.85)),'no collision with original destination rings');
 assert.ok(Math.hypot(b[0].x-b[1].x,b[0].z-b[1].z)>2.64,'enough space between the two prompts');
 for(const p of b){
  const row=map.layout.fairAttendants.find(x=>x.id===p.station);
  assert.equal(row.theme,p.theme);
  const yaw=row.yaw,fx=Math.sin(yaw),fz=Math.cos(yaw);
  const at={x:p.x+2.2*fx,z:p.z+2.2*fz,ry:0,dist:0,walking:false};
  assert.ok(g.allowed(at.x,at.z),'lead-in aisle is walkable: '+p.game);
  for(let n=0;n<32;n++)g.move(at,-fx*2.2*30/32,-fz*2.2*30/32,1/30,t.blocked);
  assert.ok(Math.hypot(at.x-p.x,at.z-p.z)<.14,'native collision portal from aisle '+p.game);
  assert.equal(t.hasFairAttendant(p.station),true);
 }
 t.destroy();
}
