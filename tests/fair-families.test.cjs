'use strict';
const assert=require('node:assert/strict');
global.THREE=require('../assets/vendor/three.min.js');global.window=global;
require('../adventure/story/street-life.js');
require('../adventure/free-walk/fair-families.js');
const api=window.FreeWalkFairFamilies,ground={allowed:()=>true,height:()=>.71};
const layout={fairAttractions:[{id:'unrelated',path:[[5,8],[6,8]]}], fairAttendants:[]};
assert.equal(api.plan({},ground).length,0);
assert.equal(api.plan(layout,{...ground,allowed:()=>false}).length,0,'no unvalidated route fallback');
const routes=api.plan(layout,ground);
assert.equal(routes.length,3);
assert.ok(routes.every(r=>r.len>15));
const entry={id:'Fair Gate',path:[[85.5,-.8],[86,0],[86,.32]]};
const protectedRoutes=api.plan({fairAttractions:[entry],fairAttendants:[{x:86,z:0}]},ground);
assert.ok(protectedRoutes.length>=2);
for(const route of protectedRoutes)for(const pt of route.pts){
  assert.ok(Math.hypot(pt.x-258,pt.z)>1.20);
  assert.ok(Math.hypot(pt.x-258,pt.z-.96)>=1.25);
}

for(const r of routes){
 const a=api.sample(r,r.len*.23), b=api.sample(r,r.len*1.23);
 assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<1e-8);
 const st=api.sample(r,.005),nd=api.sample(r,r.len-.005);
 assert.ok(Math.hypot(st.x-nd.x,st.z-nd.z)<.015,'route weld closes without a snap');
}
for(const [tier,wanted] of [['high',7],['low',6]]){
 const scene=new THREE.Scene(),service=api.mount(scene,layout,ground,{tier}), group=service.group;
 const ck=()=>service.stats();
 assert.equal(ck().groups,3);assert.equal(ck().visible,0);assert.equal(ck().balloons,0);
 assert.equal(ck().routes.flatMap(r=>r.actors).length,wanted);
 assert.ok(ck().maxActorTriangles<60000,'bounded skinned geometry');
 const tracks=new Map();
 for(const r of routes){
   const [x,z]=r.center,near={x,z};
   service.update(0,near);
   const a0=ck().routes.find(x=>x.id===r.id).actors;
   for(let i=0;i<24;i++)service.update(1/30,near);
   const a1=ck().routes.find(x=>x.id===r.id).actors;
   assert.ok(a1.every((a,i)=>Math.hypot(a.x-a0[i].x,a.z-a0[i].z)>.2));
   assert.ok(a1.some(a=>a.role==='child'&&a.size===.69)&&a1.some(a=>a.role==='parent'&&a.size>.90));
   assert.ok(group.children.filter(x=>x.isSkinnedMesh).every(x=>!x.castShadow));
   assert.ok(ck().maxAnchorError<.0001);
   assert.ok(ck().balloons>0&&ck().balloons<=(tier==='low'?3:5));
   tracks.set(r.id,ck().balloons);
 }
 service.update(.05,{x:-600,z:-600});assert.equal(ck().visible,0);assert.equal(ck().balloons,0);
 service.dispose();assert.equal(group.parent,null);
 console.log(tier,'actorTriangles',ck().maxActorTriangles,'balloon counts',Object.fromEntries(tracks));
}
