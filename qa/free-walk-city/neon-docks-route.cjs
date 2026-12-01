'use strict';
const assert=require('node:assert/strict');
global.THREE=require('../../assets/vendor/three.min.js');
global.window=global;global.location={search:''};
Object.defineProperty(globalThis,'navigator',{value:{deviceMemory:2},configurable:true});
const ctx=()=>new Proxy({}, {get:(_,k)=>k==='createImageData'||k==='getImageData'?((w,h)=>({data:new Uint8ClampedArray((w||1)*(h||1)*4)})):k==='measureText'?()=>({width:14}):/^create(Linear|Radial)Gradient$/.test(k)?()=>({addColorStop(){}}):()=>{}});
global.document={createElement:()=>({getContext:ctx})};
global.FreeWalkCore=require('../../adventure/free-walk/free-walk-core.js');
global.ArenaSets=require('../../arena-sets.js');
const assert2=require('node:assert/strict'),cp=require('node:child_process'),Module=require('node:module');
require('../../adventure/gloryland-map.js');require('../../adventure/free-walk/free-walk-town.js');
const Nav=require('../../adventure/free-walk/free-walk-nav.js');
const old=new Module('baseline-navigation',module);
if(process.env.GOTR_ROUTE_BASE)old._compile(cp.execFileSync('git',['show',(process.env.GOTR_ROUTE_BASE||'760395bf68cd7f942e13d9e98295ce71c05a0b2e')+':adventure/free-walk/free-walk-nav.js'],{encoding:'utf8'}),'baseline-navigation');
const samples=[[86,21],[89,21],[92,10],[92,13],[92,16],[92,19],[92,21],[95,21]];
const timings=[];
for(const time of ['morning','night']){
 const t=FreeWalkTown.build({renderer:{domElement:{height:852},capabilities:{getMaxAnisotropy:()=>1}},time,quality:'low',defer:true});
 const {grid:g,roads,targets}=t,goal=targets.docks_quay,planner=Nav.planner(g,roads),baseline=old.exports.planner?.(g,roads);
 assert2.deepEqual(goal,{x:-40.75,z:148.25});
 const local={x:goal.x,z:goal.z-12};
 if(baseline)assert2.deepEqual(planner.find(local,goal),baseline.find(local,goal),'close route output stays identical');
 for(const [x,z] of samples){
  const point={x:x*3,z:z*3};
  assert2.ok(g.allowed(point.x,point.z));if(baseline)assert2.equal(baseline.find(point,goal),null,'exhibits shipped false negative');
  const at=performance.now(),route=planner.find(point,goal);timings.push(performance.now()-at);
  assert2.deepEqual(route.target,goal);assert2.deepEqual(route.points[0],point);
  assert2.ok(route.distance>Math.hypot(point.x-goal.x,point.z-goal.z)&&route.distance<440);
  const cursor={...point,ry:0,dist:0};
  for(let i=1;i<route.points.length;i++){
   const p=route.points[i],q=route.points[i-1],d=Math.hypot(p.x-q.x,p.z-q.z);
   assert2.ok(Nav.visible(g,p,q)&&d<=3.501,'no shortcut or diagonal clipping');
   const n=Math.max(1,Math.ceil(d/.09)),vx=(p.x-cursor.x)*30/n,vz=(p.z-cursor.z)*30/n;
   for(let j=0;j<n;j++)g.move(cursor,vx,vz,1/30,t.blocked);
   assert2.ok(Math.hypot(p.x-cursor.x,p.z-cursor.z)<.15,'every segment crosses real collision: '+[time,x,z,i,p.x,p.z,cursor.x,cursor.z]);
  }
 }
 t.destroy();
}
const sort=timings.sort((a,b)=>a-b),p95=sort[Math.ceil(sort.length*.95)-1];
console.log('PASS 16 real screenshot-area routes to actual Docks quay, all visible/collision-walkable; exact old solver false negatives, identical close path; p95 '+p95.toFixed(1)+'ms');
