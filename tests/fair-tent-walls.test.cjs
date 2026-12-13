'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(process.env.GOTR_FAIR_WALL_ROOT || path.join(__dirname,'..'));
global.THREE=require(root+'/assets/vendor/three.min.js');global.window=global;global.location={search:''};
Object.defineProperty(globalThis,'navigator',{value:{deviceMemory:2},configurable:true});
const ctx=()=>new Proxy({}, {get:(_,k)=>k==='createImageData'||k==='getImageData'?((w,h)=>({data:new Uint8ClampedArray((w||1)*(h||1)*4)})):k==='measureText'?()=>({width:14}):/^create(Linear|Radial)Gradient$/.test(k)?()=>({addColorStop(){}}):()=>{}});
global.document={createElement:()=>({getContext:ctx})};
global.ArenaSets=require(root+'/arena-sets.js');
global.FreeWalkCore=require(root+'/adventure/free-walk/free-walk-core.js');
require(root+'/adventure/kai-campaign.js');
require(root+'/adventure/gloryland-map.js'); require(root+'/adventure/free-walk/free-walk-town.js');
const renderer={domElement:{height:852},capabilities:{getMaxAnisotropy:()=>1}};
const geom=[['purple',81.1,-7,2.55],['crimson',76.5,-22.5,1.85],['green',89.5,-26,1.65]];
function advance(town,x,z,dx,dz){
 const {grid}=town,at={x,z,ry:0,dist:0,walking:false},n=Math.ceil(Math.hypot(dx,dz)/.06);
 assert.ok(grid.allowed(x,z), 'valid movement start '+JSON.stringify({x,z,dx,dz}));
 for(let i=0;i<n;i++)grid.move(at,dx*30/n,dz*30/n,1/30,()=>false,'straight');
 return at;
}
for(const time of ['day','night']){
 const town=FreeWalkTown.build({renderer,time,quality:'low',defer:true});
 try{
 const {grid,S,map:{layout}}=town, door=layout.fairTentEntrance,numbers={time,walls:0,leaks:0,canExit:0,door:0,gates:0};
 for(const [name,x,z,r] of geom){
   const baseR=r*S;
   for(let k=0;k<32;k++){
     const q=(k+.31)*Math.PI/16,dq=Math.abs(Math.atan2(Math.sin(q-Math.PI/2),Math.cos(q-Math.PI/2)));
     if(name==='crimson'&&dq<.47)continue;
     const X=Math.cos(q),Z=Math.sin(q),x0=x*S+X*(baseR+1.05),z0=z*S+Z*(baseR+1.05);
     if(!grid.allowed(x0,z0))continue; // neighbouring furniture can already cover the approach
     const end=advance(town,x0,z0,-X*2.1,-Z*2.1), remainder=Math.hypot(end.x-x*S,end.z-z*S);
     numbers.walls++;
     if(remainder<baseR-.35)numbers.leaks++;
     assert.ok(remainder>baseR-.35, JSON.stringify({time,name,q,end,remainder,baseR}));
     if(name==='crimson'){
       const ix=x*S+X*(baseR-1.1),iz=z*S+Z*(baseR-1.1);
       if(!grid.allowed(ix,iz))continue;
       const out=advance(town,ix,iz,X*2.2,Z*2.2);
       if(Math.hypot(out.x-x*S,out.z-z*S)>baseR+.35)numbers.canExit++;
       assert.ok(Math.hypot(out.x-x*S,out.z-z*S)<baseR+.35,'inside cannot walk out through cloth');
     }
   }
 }
 for(const offset of [-.65,0,.65]){
   const x=door.x*S+offset,start=door.frontZ*S+1.3,end=door.z*S+1.0;
   const a=advance(town,x,start,0,end-start);assert.ok(Math.abs(a.z-end)<.12,'walk IN through exhibition door '+JSON.stringify({time,x,start,end,a}));
   const b=advance(town,x,end,0,start-end);assert.ok(Math.abs(b.z-start)<.12,'walk OUT through exhibition door');
   numbers.door+=2;
 }
 // Every caption must still be reachable from the gallery's open aisle.
 const open=(x,z)=>Math.hypot(x,z)*S<door.radius*S-.10&&(door.z+z)*S<door.frontZ*S-.10
     &&grid.allowed((door.x+x)*S,(door.z+z)*S);
 const points=FreeWalkCore.galleryAnchors(open), visited=new Set(), ids=new Set(), queue=[[0,25]];
 assert.equal(points.length,9);
 while(queue.length){
   const [x,z]=queue.pop(), key=x+','+z, X=x*.04,Z=z*.04;
   if(visited.has(key)||!open(X,Z))continue;
   visited.add(key);
   const caption=FreeWalkCore.galleryExhibit(X,Z,null,points);if(caption)ids.add(caption.id);
   queue.push([x+1,z],[x-1,z],[x,z+1],[x,z-1]);
 }
 assert.equal(ids.size,9,'all nine captions reachable from the doorway aisle');
 numbers.captions=ids.size;
 for(const gate of layout.fairCirculation.gates){
   for(let i=1;i<gate.path.length;i++){
     const [[x,z],[X,Z]]=gate.path.slice(i-1,i+1);
     const a=advance(town,x*S,z*S,(X-x)*S,(Z-z)*S);
     assert.ok(Math.hypot(a.x-X*S,a.z-Z*S)<.17,'fair gate remains open: '+gate.id);
   }
   numbers.gates++;
 }
 const count=layout.fairTentWallSamples?.length||0;
 assert.ok(count>128&&count<1500);
 assert.ok(numbers.walls>=45);
 console.log(JSON.stringify({...numbers,samples:count}));
 }finally{town.destroy();}
}
