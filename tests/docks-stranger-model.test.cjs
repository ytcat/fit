'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const THREE=require('../assets/vendor/three.min.js');
const box={THREE,window:{addEventListener(){}}};vm.createContext(box);
for(const f of ['story-cast.js','docks-sets.js']) vm.runInContext(fs.readFileSync('adventure/story/'+f,'utf8'),box);
const Core=require('../adventure/story/dream-core.js'), win=require('../adventure/story/docks-core.js').variants.dream_docks_after.win;
const stage=new THREE.Scene(), c=box.window.DocksSets.stranger(stage,'offscreen');
const objects=[];c.root.traverse(o=>{if(o.isMesh)objects.push(o);});
assert.ok(objects.length<=13);
const triangles=objects.reduce((total,o)=>total+o.geometry.attributes.position.count/3,0);
assert.ok(triangles>=2000&&triangles<5200,'mobile shot draw budget');
assert.equal(new Set(objects.map(o=>o.material)).size,1,'one shared material with no texture');
assert.equal(objects[0].material.map,null);
for(const m of objects){
  const p=m.geometry.attributes.position.array;
  assert.ok(p.every(Number.isFinite),m.name+' has finite vertices');
  assert.ok(m.geometry.attributes.normal.array.every(Number.isFinite),m.name+' has finite normals');
}
const apply=(t,talk=false)=>{const s=Core.sample(win,t);c.frame(s.actors.offscreen,s.actors,talk,.04,t);return s;};
apply(5.6);assert.equal(c.root.visible,false);
apply(9.2,true);assert.equal(c.root.visible,true);
const jaw=c.root.getObjectByName('Subtle speaking jaw').parent;
assert.ok(jaw.rotation.x<0);
apply(10.6,false);assert.equal(jaw.rotation.x,0);
const shoes=objects.filter(o=>o.name==='Flat walking shoe').map(o=>o.parent);
assert.equal(shoes.length,2);
let distance=0, lifts=0;
for(let t=11.3;t<15.5;t+=.027){
 const s=apply(t);
 assert.equal(c.root.position.z,s.actors.offscreen.z);
 assert.ok(shoes.some(f=>f.position.y<.087),'at least one grounded foot');
 lifts+=shoes.filter(f=>f.position.y>.100).length;
 distance=s.actors.offscreen.dist;
}
assert.ok(lifts>40 && distance>4.7,'multiple animated steps through the aisle');
apply(16.0);assert.equal(c.root.visible,false);
let freed=0;
for(const o of objects)o.geometry.addEventListener('dispose',()=>freed++);
objects[0].material.addEventListener('dispose',()=>freed++);
c.dispose();assert.equal(stage.children.length,0);assert.equal(freed,objects.length+1);
console.log('docks stranger:',triangles,'triangles;',objects.length,'meshes; one texture-free material and complete disposal');
