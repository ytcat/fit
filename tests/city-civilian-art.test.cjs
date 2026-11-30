'use strict';
// Town-only art must preserve the film rigs, one-draw batching and native walk.
const assert=require('node:assert/strict'),fs=require('node:fs');
global.THREE=require('../assets/vendor/three.min.js');global.window=global;
require('../adventure/story/street-life.js');
const L=StreetLife;
assert.equal(L.civilianLooks.length,10);
assert.equal(new Set(L.civilianLooks.map(o=>o.id)).size,10);
assert.equal(new Set(L.civilianLooks.map(o=>o.species)).size,6);
assert.equal(new Set(L.civilianLooks.map(o=>o.coat)).size,6);
assert.equal(new Set(L.civilianLooks.map(o=>o.carry).filter(Boolean)).size,3);
assert.deepEqual(L.walkers.map(o=>o.id),['rabbit in a coat','bear with a shopping bag','cat with a dog','dog in a suit']);
const regular=L.walkers.map(L.walker);
assert.deepEqual(regular.map(m=>m.geometry.attributes.position.count/3),[596,576,564,564],'same introductory and bus walkers');
assert.ok(regular.every(m=>!m.geometry.index&&!m.userData.civilian));
const before=regular[0], books=[];
for(const look of L.civilianLooks){
  const m=L.civilianWalker(look),g=m.geometry,{position,normal,color,skinIndex,skinWeight}=g.attributes;
  assert.ok(m.isSkinnedMesh&&g.index&&g.groups.length===0&&!Array.isArray(m.material));
  let meshes=0;m.traverse(o=>{if(o.isMesh)meshes++;});assert.equal(meshes,1,'outfit and props stay in this one draw');
  assert.equal(g.index.array.constructor.name,'Uint16Array');
  const tri=g.index.count/3;assert.ok(tri>1350&&tri<=3100,look.id+' modest phone budget');
  assert.ok(position.count<2800);
  const bounds={maxX:0,maxZ:0,minY:Infinity,maxY:-Infinity};
  let blend=0;
  for(let i=0;i<position.count;i++){
    for(const a of [position,normal,color])assert.ok(Number.isFinite(a.getX(i)+a.getY(i)+a.getZ(i)),look.id+' finite rendering attributes');
    const sum=skinWeight.getX(i)+skinWeight.getY(i)+skinWeight.getZ(i)+skinWeight.getW(i);
    assert.ok(Math.abs(sum-1)<1e-6);
    assert.ok(skinIndex.getX(i)<12&&skinIndex.getY(i)<12);
    if(skinWeight.getX(i)>.05&&skinWeight.getY(i)>.05)blend++;
    bounds.maxX=Math.max(bounds.maxX,Math.abs(position.getX(i)));bounds.maxZ=Math.max(bounds.maxZ,Math.abs(position.getZ(i)));
    bounds.minY=Math.min(bounds.minY,position.getY(i));bounds.maxY=Math.max(bounds.maxY,position.getY(i));
  }
  assert.ok(blend>100,'continuous sleeves/legs skin across joints');
  assert.ok(bounds.minY>=0&&bounds.maxY<2.09&&bounds.maxX<.40&&bounds.maxZ<.36);
  function pose(m){
    return Object.values(m.userData.bones).map(b=>[b.name,b.parent?.name?.startsWith('walker')?'root mesh':b.parent?.name,...b.position.toArray(),...b.quaternion.toArray()]);
  }
  for(const ph of [0,.24,.49,.75,1]){
    L.walkPose(before,ph);L.walkPose(m,ph);
    assert.deepEqual(pose(m),pose(before),'movement and existing skeleton unchanged');
  }
  books.push({id:look.id,tri,blendedVertices:blend,height:+bounds.maxY.toFixed(3)});
}
assert.ok(Math.max(...books.map(o=>o.height))-Math.min(...books.map(o=>o.height))>.14,'visible animal silhouettes vary in height');
assert.ok(books.reduce((s,x)=>s+x.tri,0)<29000,'entire ten-resident pool under 29k triangles');
const town=fs.readFileSync(require.resolve('../adventure/free-walk/free-walk-town.js'),'utf8');
assert.ok(town.includes('MAX_WALKERS = 10')&&town.includes("opts.quality === 'low' ? 6 : MAX_WALKERS"));
console.log('PASS varied civilians, unchanged gait and film, controlled one-draw budgets',JSON.stringify(books));
