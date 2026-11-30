'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const THREE=require('../assets/vendor/three.min.js');
function read(p){return fs.readFileSync(p,'utf8');}
function load(tree,sets){const box={THREE};box.window=box;vm.createContext(box);vm.runInContext(tree,box);if(sets)vm.runInContext(sets,box);return box;}
const treePath='adventure/story/city-trees.js',now=load(read(treePath),read('adventure/free-walk/free-walk-sets.js'));
const digest=x=>{const h=crypto.createHash('sha256');for(const v of [x.wood,x.leaf])for(const c of ['p','n','c'])h.update(Buffer.from(v[c].buffer));return h.digest('hex');};
// Fingerprints of the authored dcef4a72 (2.06) templates.
const old={broad:'093b40a910d87bca8cd0a03985aa4469108f0a2bdd3f9773fb886867a4a68f55',upright:'d01b6059b5f47d87d11aa76bf3d5811fe4eca6c93aa17356ef18175fa4a3b7a3'};
for(const f of Object.keys(old))assert.equal(digest(now.CityTrees.template(f)),old[f],f+' mesh remains unchanged for existing story sets');
const tpl=now.CityTrees.template('willow');
assert.ok(now.CityTrees.triangles('willow')<now.CityTrees.triangles('upright'),'long-leaf tree budget fits an existing narrow tree slot');
let long=0, droops=0;
for(let i=0;i<tpl.leaf.p.length;i+=18){
 const p=tpl.leaf.p,b=new THREE.Vector3(...p.slice(i,i+3)),t=new THREE.Vector3(...p.slice(i+6,i+9));
 if(t.distanceTo(b)>.42)long++;
 if(t.y<b.y-.18)droops++;
}
assert.ok(droops>300&&long>500,'long leaves hang down instead of making another round crown');
const scene=new THREE.Scene(),list=Array.from({length:50},(_,i)=>({x:(i%10-.5)*.65,z:Math.floor(i/10)*.8,y:.4,s:.72,parkTone:'#688048'}));
const src=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial(),list.length),orig=[];
for(let i=0;i<list.length;i++){
 const o=list[i]; const m=i===0?new THREE.Matrix4().makeScale(0,0,0):new THREE.Matrix4().makeTranslation(o.x*3,o.y*3,o.z*3);
 orig.push(m.elements.map(Math.fround));src.setMatrixAt(i,m);
}
const map={layout:{marketFrame:{o:[100,100],U:[1,0],Wv:[0,1]},inst:{trees:{mesh:src,list}}}};
assert.equal(now.FreeWalkSets.dressing({map,scene,tier:'low'}),null,'low-tier trees are unchanged');
const dress=now.FreeWalkSets.dressing({map,scene});
for(let i=0;i<4;i++)dress.update({x:4,z:4});
const results=Array.from(dress.stats());
assert.ok(results.some(x=>x.form==='willow'&&x.shown>0&&x.shown<=6));
assert.ok(results.reduce((a,n)=>a+n.shown,0)<=36);
const m=new THREE.Matrix4();src.getMatrixAt(0,m);assert.deepEqual(m.elements,orig[0],'old dead instance is still hidden');
for(let i=0;i<4;i++)dress.update({x:150,z:180});
for(let i=0;i<orig.length;i++){src.getMatrixAt(i,m);assert.deepEqual(m.elements,orig[i],'moving out of close detail restores the exact original tree matrix');}
dress.dispose();
assert.equal(scene.children.length,0,'GPU detail meshes removed on world dispose');
console.log('PASS park trees: legacy assets exact, distinct long drooping leaves, bounded walk-only instancing and exact fallback');
const palm=now.CityTrees.template('palm');
const spread=a=>{
 const b=new THREE.Box3();
 for(let i=0;i<a.length;i+=3)b.expandByPoint(new THREE.Vector3(a[i],a[i+1],a[i+2]));
 return b;
};
const fronds=spread(palm.leaf.p), trunk=spread(palm.wood.p);
assert.ok(fronds.min.y>3.8 && fronds.max.y>5, 'fronds are carried high above foot traffic');
assert.ok(fronds.max.x-fronds.min.x>2.7 && fronds.max.z-fronds.min.z>2.7, 'radial frond canopy');
assert.ok(trunk.min.y<0&&trunk.max.y>4.6,'no floating palm trunk');
assert.ok(now.CityTrees.triangles('palm')<800,'pinnate palms are fewer than 800 triangles');
const pList=Array.from({length:12},(_,i)=>({x:16+i*.8,z:3,s:1,y:.05}));
const pSrc=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial(),pList.length);
const pOrig=pList.map(o=>new THREE.Matrix4().makeTranslation(o.x*3,o.y*3,o.z*3));
pOrig.forEach((m,i)=>pSrc.setMatrixAt(i,m));
const withPalms={layout:{...map.layout,inst:{...map.layout.inst,palms:{mesh:pSrc,list:pList}}}};
const d2=now.FreeWalkSets.dressing({map:withPalms,scene});
for(let i=0;i<6;i++)d2.update({x:52,z:8});
assert.equal(d2.stats().find(o=>o.form==='palm').shown,4);
assert.ok(d2.stats().reduce((sum,x)=>sum+x.shown,0)<=36);
for(let i=0;i<6;i++)d2.update({x:750,z:800});
for(let i=0;i<pOrig.length;i++){
 pSrc.getMatrixAt(i,m);
 assert.deepEqual(m.elements,pOrig[i].elements.map(Math.fround));
}
d2.dispose();
assert.equal(scene.children.length,0);
console.log('PASS palms: high rooted frond canopy, bounded triangle and slot budget, true fallback');
