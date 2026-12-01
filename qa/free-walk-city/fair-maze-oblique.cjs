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
const fs=require('node:fs'),T=THREE;
const src=fs.readFileSync('adventure/free-walk/free-walk.js','utf8');
const config=src.slice(src.indexOf('  const VENUE_VIEW'),src.indexOf('  const lockedView'));
const lookup=src.slice(src.indexOf('  function mazeHidesActor'),src.indexOf('  function place(snap,'));
const {VENUE_VIEW,MAZE_VIEW,PAVILION_VIEW,mazeHidesActor}=new Function('THREE',config+lookup+'return {VENUE_VIEW,MAZE_VIEW,PAVILION_VIEW,mazeHidesActor};')(T);
assert.equal(MAZE_VIEW.yaw,PAVILION_VIEW.yaw);assert.equal(MAZE_VIEW.pitch,PAVILION_VIEW.pitch);
const map=run('night'),S=map.S;
try{
 const t=map,L=t.map.layout.fairMaze.bounds, hedge=t.scene.getObjectByName('Midnight Fair living hedges'), camera=new T.PerspectiveCamera(50,393/852,.1,520);
 t.scene.updateMatrixWorld(true);
 let n=0,covered=0,coveredWithHint=0,miss=0,open=0,hiddenHints=0,clears=0;
 for(let z=L.z0*S+.45;z<L.z1*S-.4;z+=.96)for(let x=L.x0*S+.45;x<L.x1*S-.4;x+=.96){
  if(!t.grid.allowed(x,z))continue;
  for(const D of [MAZE_VIEW.min,MAZE_VIEW.distance,MAZE_VIEW.max]){
   n++;
   const floor=t.grid.height(x,z),p=VENUE_VIEW.pitch, eye=new T.Vector3(x-Math.cos(p)*D,floor+1.25+Math.sin(p)*D,z);
   const hits=[];
   for(const y of [1.60,2.09]){
    const r=new T.Vector3(x,floor+y,z).sub(eye), ray=new T.Raycaster(eye,r.clone().normalize(),.1,r.length()-.12);
    hits.push(Boolean(ray.intersectObject(hedge,false)[0]));
   }
   const mark=mazeHidesActor(hedge,new T.Raycaster(),eye,x,floor+1.60,z);
   if(hits.every(Boolean)){covered++;if(mark)coveredWithHint++;else miss++;;}
   if(!hits.some(Boolean)){open++;if(!mark)clears++;else hiddenHints++;}
   camera.position.copy(eye);camera.lookAt(x,floor+1.25,z);camera.updateMatrixWorld();
   const whollyVisible=[L.x0,L.x1].flatMap(mx=>[L.z0,L.z1].map(mz=>new T.Vector3(mx*S,floor,mz*S).project(camera))).every(v=>Math.abs(v.x)<1&&Math.abs(v.y)<1&&v.z>0&&v.z<1);
   assert.equal(whollyVisible,false,'bounded zoom never shows all four maze corners');
  }
 }
 assert.ok(n>500&&covered>0);assert.equal(miss,0,'every completely hidden actor gets the hint');
 assert.equal(clears,open,'unobstructed lanes do not show a hint');
 console.log({n,covered,coveredWithHint,open,hiddenHints,clears});
}finally{map.destroy();}
