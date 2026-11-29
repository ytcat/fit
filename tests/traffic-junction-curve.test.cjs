'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../adventure/free-walk/free-walk-core.js');
const roads=C.roadGraph([
 {a:[-26,0],b:[0,0],w:10},{a:[0,0],b:[0,28],w:10},
 {a:[0,0],b:[0,-28],w:10},{a:[0,0],b:[28,0],w:10},
],.01);
const close=(a,b,d=1e-6)=>assert.ok(Math.abs(a-b)<d,`${a} vs ${b}`);
function build(kind,i,ok=()=>true){
 const v={kind},next={e:i,dir:1};
 return C.junctionPath(roads,0,1,next,v,(p,c)=>C.junctionInsideRoad(roads,p,0,next,c)&&ok(p,c));
}
test('eligible body types have smooth lane tangents and near-uniform arc metres',()=>{
 for(const kind of Object.keys(C.FLEET))for(const i of [1,2,3]){
  const A=build(kind,i);
  if(kind==='bus'&&i!==3){assert.equal(A,null,'the full-length bus cannot make the compact turn');continue;}
  assert.ok(A,kind+' turn '+i);
  const a=C.junctionPose(A,0),b=C.junctionPose(A,A.len),entry=C.lanePose(roads,0,1,A.start),exit=C.lanePose(roads,i,1,A.end);
  for(const k of ['x','z','ux','uz']){close(a[k],entry[k]);close(b[k],exit[k]);}
  let prev=a;
  for(let j=1;j<=80;j++){
   const p=C.junctionPose(A,j/80*A.len);
   close(Math.hypot(p.x-prev.x,p.z-prev.z),A.len/80,.025);
   assert.ok(Math.abs(Math.atan2(Math.sin(p.ry-prev.ry),Math.cos(p.ry-prev.ry)))<.15);
   assert.ok(C.junctionInsideRoad(roads,p,0,{e:i,dir:1},{kind}));
   prev=p;
  }
 }
});
test('a person inside the swept outer front corner blocks and clears',()=>{
 const v={kind:'van'},A=build(v.kind,1),s=A.len*.64,pose=C.junctionPose(A,s);
 const p={x:pose.x+pose.rx*1.12+pose.ux*2.2,z:pose.z+pose.rz*1.12+pose.uz*2.2};
 assert.ok(C.junctionRoom(A,0,v,p,20)<s);
 assert.ok(C.junctionRoom(A,A.len*.37,v,p,20)<s-A.len*.37);
 assert.equal(C.junctionRoom(A,0,v,{x:88,z:98}),Infinity);
 assert.ok(C.overlapsPoint(pose,v,p));
 assert.equal(build(v.kind,1,(p,c)=>!C.overlapsPoint(p,c,{x:pose.x,z:pose.z})),null);
 assert.equal(C.junctionPath(roads,0,1,{e:0,dir:-1},v),null);
});
