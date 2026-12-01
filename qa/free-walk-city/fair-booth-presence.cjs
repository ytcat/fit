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
 const rows=t.scene.getObjectByName('Fair kiosks collision').userData.rows;
 assert.equal(rows.length,5,'one physical attraction per theme, not nine stands');
 const stalls=map.layout.fairAttendants.filter(a=>a.kind==='stall');
 assert.deepEqual(stalls.map(a=>a.theme),['ring-toss','duck-targets','ball-toss','boxing','high-striker']);
 const titles=map.group.getObjectByName('signs');
 assert.ok(titles,'the production scene has the authored signage atlas');
 const box=b.find(s=>s.game==='boxing-machine');
 assert.ok(box.x>276&&box.z<-59 && rows[3][1]<-19,'actual Boxing relocated past the paved junction');
 assert.ok(rows[4][1]>-.5,'High Striker is still beside the entrance lane');
 const fx=Math.sin(rows[3][2]),fz=Math.cos(rows[3][2]);
 assert.ok(g.allowed(box.x,box.z),'new real ticket marker has footing');
 const line=[[86,3.2],[86,-8],[88,-15.5],[91,-19.3], [(rows[3][0]+fx*1.83),(rows[3][1]+fz*1.83)],[box.x/S,box.z/S]];
 const go=(from,to)=>{
   const [x,z]=from.map(v=>v*S), [tx,tz]=to.map(v=>v*S);
   const walker={x,z,ry:0,dist:0,walking:false};
   if(!g.allowed(x,z)||!g.allowed(tx,tz))return false;
   const u=tx-x,v=tz-z,N=Math.max(1,Math.ceil(Math.hypot(u,v)/.10));
   for(let i=0;i<N;i++)g.move(walker,u*30/N,v*30/N,1/30,t.blocked);
   return Math.hypot(walker.x-tx,walker.z-tz)<.2;
 };
 function clear(a,b) {
   if(go(a,b)) return true;
   // Landings bend around fixtures. Search the shoulder by each path intake,
   // requiring both halves to pass the real player collision/movement API.
   for(let f of [.35,.5,.68])for(let r=.16;r<=2.25;r+=.16)for(let j=0;j<16;j++){
     const angle=j*Math.PI/8, q=[a[0]+(b[0]-a[0])*f+r*Math.cos(angle),a[1]+(b[1]-a[1])*f+r*Math.sin(angle)];
     if(go(a,q)&&go(q,b))return true;
   }
   return false;
 }
 for(let i=1;i<line.length;i++)assert.ok(clear(line[i-1],line[i]),'clear gate→Boxing route at '+line[i]);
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
console.log('PASS real daytime/night sidewalk from the Fair marquee to the relocated boxing ticket, both arcade approaches and original maze ring clearance');
