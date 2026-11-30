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
for(const mode of ['day','morning','baseline-night','night']){
 const time=mode==='baseline-night'?'night':mode,saved=FreeWalkVenueAttendants.mountFair;
 if(mode==='baseline-night')FreeWalkVenueAttendants.mountFair=()=>null;
 const t=run(time),L=t.map.layout,G=t.grid,S=t.S;
 assert.deepEqual(L.fairOperatingHours,{activities:'night',attendants:'night',publicPaths:'always',maze:'always'});
 FreeWalkVenueAttendants.mountFair=saved;
 const names=L.fairAttractions.map(a=>a.id),stations=L.fairAttendants;
 assert.equal(names.length,10);assert.equal(stations.length,19);assert.equal(new Set(stations.map(s=>s.id)).size,19);
 assert.equal(stations.filter(s=>s.kind==='stall').length,9);
 // Exact centres of the removed structures are open again; the game row
 // footprint and the entrance approach remain checked below.
 const removed=[[82.73,-2.42],[76.96,-13.60],[95.15,-24.13],[76.14,-26.45],[98.80,-6.71]];
 for(const [x,z] of removed)assert.ok(G.allowed(x*S,z*S),'no obsolete blocker at '+[x,z]);
 const ring=t.scene.getObjectByName('Fair maze ticket ground ring');
 assert.ok(ring&&!ring.visible&&ring.children.length===2);
 assert.deepEqual(ring.children.map(m=>m.material.color.clone().convertLinearToSRGB().toArray().map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('')),['49301d','ffbf58']);
 assert.ok(ring.children.every(m=>m.userData.fwSolid===false));
 assert.equal(ring.position.x,L.fairMaze.entrance.x);assert.equal(ring.position.z,L.fairMaze.entrance.z);
 assert.ok(G.allowed(ring.position.x*S,ring.position.z*S));
 const routeTargets=[...Object.values(t.targets),...t.places.map(p=>p.spawn)].filter(Boolean);
 assert.ok(routeTargets.every(p=>Math.hypot(p.x-ring.position.x*S,p.z-ring.position.z*S)>1.335+1.85),
   'ticket ring cannot collide with original named/story destination rings');
 const walk=(a,b)=>{
  const [x,z]=a.map(v=>v*S),[u,w]=b.map(v=>v*S);
  if(!G.allowed(x,z)||!G.allowed(u,w))return false;
  const point={x,z,ry:0,dist:0,walking:false},n=Math.max(1,Math.ceil(Math.hypot(u-x,w-z)/.07));
  for(let i=0;i<n;i++)G.move(point,(u-x)*30/n,(w-z)*30/n,1/30,t.blocked);
  return Math.hypot(point.x-u,point.z-w)<.13;
 };
 // Assert player travel through original audited approaches with the actual collision field.
 const failed=L.fairAttractions.flatMap(a=>a.path.slice(1).flatMap((end,i)=>walk(a.path[i],end)?[]:[[a.id,i,a.path[i],end]]));
 // Staffing is decorative: the same post-removal field must be unaffected.
 if(mode==='baseline-night'){unattended=failed;t.destroy();continue;}
 if(time!=='night')assert.deepEqual(failed,[]);
 else assert.deepEqual(failed,unattended,'night vendors must not change the route collision field');
 const openBy=([_,i,a,b])=>{
   const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2;
   for(let k=1;k<=5;k++)for(let j=0;j<12;j++){
    const u=[mx+k*.16*Math.cos(j*Math.PI/6),mz+k*.16*Math.sin(j*Math.PI/6)];
    if(walk(a,u)&&walk(u,b))return true;
   }
   return false;
 };
 assert.ok(failed.every(openBy),'all 10 terminal approaches remain accessible');
 assert.ok(stations.every(s=>G.allowed(s.x*S,s.z*S)));
 if(time!=='night'){
   assert.equal(groups(t.scene).length,1);
   const [anchor]=groups(t.scene)[0].userData.anchors;
   assert.deepEqual(t.snapshot().fairAttendants.ids,['fair-maze']);
   assert.ok(t.hasFairAttendant('fair-maze')&&!t.hasFairAttendant('ferris-wheel'));
   assert.ok(G.allowed(anchor.x,anchor.z));
   t.park();assert.equal(t.hasFairAttendant('fair-maze'),false);
   t.resume(true);assert.equal(t.hasFairAttendant('fair-maze'),true);
   compare=stations;
 }else{
   assert.deepEqual(stations,compare);assert.equal(groups(t.scene).length,1);
   const service=groups(t.scene)[0],anchors=service.userData.anchors;
   assert.ok(t.hasFairAttendant('fair-maze')&&t.hasFairAttendant('ferris-wheel'));
   assert.equal(anchors.length,19);assert.ok(service.userData.stats().species.length>=6);
   for(const a of anchors){
    const s=stations.find(s=>s.id===a.id);
    assert.equal(a.yaw,s.yaw);
    assert.ok(G.allowed(a.x,a.z),'grounded actual body: '+s.id);
    const shift=Math.hypot(a.x-s.x*S,a.z-s.z*S);
    if(s.present){assert.ok(s.present.some(([x,z])=>Math.hypot(a.x-x*S,a.z-z*S)<.001),'shoulder position clear '+s.id+JSON.stringify(s.present.map(([x,z])=>[x,z,G.allowed(x*S,z*S)])))}else assert.ok(shift<=.49&&(['fair-booth-9','ferris-wheel','drop-tower'].includes(s.id)?shift>0:shift===0));
    assert.equal(a.y,G.height(a.x,a.z));
   }
   function distance([ax,az],[bx,bz],x,z){
    const dx=bx-ax,dz=bz-az,h=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
    return Math.hypot(x-ax-h*dx,z-az-h*dz)*S;
   }
   const approaches=L.fairAttractions.flatMap(a=>a.path.slice(1).map((p,i)=>[a.path[i],p]));
   const nearest=Math.min(...anchors.flatMap(a=>approaches.map(([p,q])=>distance(p,q,a.x/S,a.z/S))));
   assert.ok(nearest>=.75,'at least 75 cm of NPC-to-centreline clearance: '+nearest);
   console.log('Nearest attendee-to-approach centreline: '+nearest.toFixed(3)+' m');
   const camera=new THREE.PerspectiveCamera();
   for(const a of anchors){
    t.update(.22,{x:a.x,z:a.z},camera);
    const v=t.snapshot().fairAttendants;
    assert.equal(v.placed,19);assert.ok(v.animated>0&&v.animated<=3&&v.rigPool<=3);
    assert.ok(service.children.filter(o=>o.isMesh).every(o=>!o.castShadow&&o.userData.fwSolid===false));
    const tri=service.children.filter(o=>o.visible&&o.isMesh).reduce((n,o)=>n+o.geometry.index.count/3*(o.isInstancedMesh?o.count:1),0);
    assert.ok(tri<7000);
   }
   t.update(.22,{x:0,z:0},camera);assert.equal(service.visible,false);
   t.park();assert.equal(groups(t.scene).length,0);t.resume(true);assert.equal(groups(t.scene).length,1);
 }
 t.destroy();assert.equal(groups(t.scene).length,0);
 console.log(time+': real 10 approaches, 19 footprints, '+(time==='night'?'all stations staffed, phone cap, park/resume/dispose':'public paths stay walkable, only the paid maze is staffed'));
}
