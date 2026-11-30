'use strict';
const assert=require('node:assert/strict');
global.window=global;
global.THREE=require('../../assets/vendor/three.min.js');
global.ArenaSets=require('../../arena-sets.js');
require('../../adventure/story/dog-walker.js');require('../../adventure/free-walk/venue-attendants.js');
const themes=['baker','fish','spice','olive','textile','fruit'];
const people=Array.from({length:27},(_,i)=>({id:'fixture-'+i,theme:themes[i%themes.length],x:i*5,z:2,yaw:Math.PI}));
for(const tier of ['low','high']){
  const scene=new THREE.Scene(), parent=new THREE.Group(); scene.add(parent);
  parent.position.set(11,1.7,39); parent.rotation.y=Math.PI*.25;scene.updateMatrixWorld(true);
  const venue=FreeWalkVenueAttendants.mount(parent,people,{tier}), cap=tier==='low'?3:6;
  assert.ok(venue);
  assert.equal(venue.stats().placed,27);
  assert.equal(venue.stats().staticBatches,6);
  const triangleCount=m=>m.geometry.index.count/3*(m.isInstancedMesh?m.count:1);
  const v=new THREE.Vector3();
  for(let i=0;i<people.length;i++){
    const e=people[i],t=i*.7;parent.localToWorld(v.set(e.x,0,e.z));
    venue.update(v,null,t);
    assert.ok(venue.stats().animated>0&&venue.stats().animated<=cap);
    assert.ok(venue.stats().rigPool<=cap);
    assert.ok(venue.stats().rendered<=(i===0||i===26?26:27));
    const meshes=venue.group.children.filter(o=>o.visible);
    assert.ok(meshes.every(o=>o.userData.fwSolid===false&&!o.castShadow));
    if(tier==='low')assert.ok(meshes.reduce((n,m)=>n+triangleCount(m),0)<7000);
    const active=meshes.find(o=>o.isSkinnedMesh&&Math.abs(o.position.x-e.x)<.001);
    assert.ok(active,'nearest vendor uses the animated mesh');
    const head=active.userData.bones.head.rotation.y;venue.update(v,null,t+.1);
    assert.notEqual(head,active.userData.bones.head.rotation.y,'visible rig actually moves');
  }
  venue.dispose(); assert.equal(parent.children.length,0);
}
console.log('Venue attendants: bounded active pool, moving weighted rigs, phone budget and cleanup passed');
