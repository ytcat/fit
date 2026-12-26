'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(process.argv[2]||'.'),baseline=process.argv[3]==='baseline';
global.THREE=require(path.join(root,'assets/vendor/three.min.js'));global.window=global;
global.document={createElement:()=>({getContext:()=>new Proxy({createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]||(()=>{})})})};
global.requestAnimationFrame=()=>0;
// Real Three geometries/materials and actual TrainingArena Heavy builder; only the
// PMREM generator is stood in for on this no-WebGL source test.
let environmentsMade=0,environmentsDisposed=0;
THREE.PMREMGenerator=class{fromScene(){environmentsMade++;return {texture:new THREE.Texture(),dispose(){environmentsDisposed++;}};}dispose(){}};
for(const f of ['render-look.js','gym-details.js','training-arena.js'])vm.runInThisContext(fs.readFileSync(path.join(root,f),'utf8'),{filename:f});
const scene=new THREE.Scene();scene.add(new THREE.HemisphereLight(0xffffff,0x565656,.5));
const sharedMap=new THREE.Texture(),arena=Object.create(TrainingArena.prototype);
arena.dark=new THREE.MeshStandardMaterial();arena.heavyLeather=new THREE.MeshStandardMaterial({bumpMap:sharedMap});arena.leather=new THREE.MeshStandardMaterial();arena.accent=new THREE.MeshStandardMaterial();
arena.models={};arena.mode='none';
const shared=[arena.dark,arena.heavyLeather,arena.leather,arena.accent],sharedCounts=new Map(shared.map(m=>[m,0]));let sharedMapCount=0;
sharedMap.addEventListener('dispose',()=>sharedMapCount++);
for(const m of shared){m.addEventListener('dispose',()=>sharedCounts.set(m,sharedCounts.get(m)+1));scene.add(new THREE.Mesh(new THREE.BoxGeometry(),m));}
const h=RenderLook.attach(scene,{toneMappingExposure:1},{look:'hall',high:true,noHook:true});
assert(h.env&&h.isHigh);const initial=h.stats().materials;assert.equal(initial,4);
const renew=()=>{for(let j=0;j<60;j++)h.tick();};const count=[];
for(let i=0;i<3;i++){
 const target=arena.heavy();arena.models.heavy=target;arena.mode='heavy';scene.add(target);
 const seam=target.getObjectByName('Fine stitched seams').material,geo=new Set();target.traverse(n=>{if(n.isMesh)geo.add(n.geometry);});
 const counts=new Map([...geo].map(g=>[g,0]));for(const g of geo)g.addEventListener('dispose',()=>counts.set(g,counts.get(g)+1));
 let seamCount=0;seam.addEventListener('dispose',()=>seamCount++);
 renew();assert(h.saved.has(seam),'actual station was tracked by hall environment');
 scene.remove(target);arena.mode='none';assert(arena.releaseInactiveHeavy());
 assert.equal(seamCount,1);assert([...counts.values()].every(k=>k===1));assert(!arena.models.heavy);
 assert.equal([...sharedCounts.values()].reduce((a,b)=>a+b,0),0);assert.equal(sharedMapCount,0);
 assert(shared.every(m=>h.saved.has(m)),'persistent shared materials retain original look ownership');
 const tracked=h.saved.has(seam);count.push({geometries:geo.size,seamDisposals:seamCount,tracked,retained:h.stats().materials});
 assert.equal(tracked,baseline);assert.equal(h.stats().materials,initial+(baseline?i+1:0));
}
console.log('HOME_HEAVY_SOURCE',JSON.stringify({baseline,initial,count,environment:!!h.env}));
assert.equal(environmentsMade,1);assert.equal(environmentsDisposed,0);
// A disposed material still attached to a mesh can be recreated by Three on
// the next frame. The look re-acquires it on the next normal scan.
const reusable=new THREE.MeshStandardMaterial({envMapIntensity:.31}),r=new THREE.Mesh(new THREE.BoxGeometry(),reusable);scene.add(r);renew();assert(h.saved.has(reusable));
reusable.dispose();assert.equal(h.saved.has(reusable),baseline);
if(!baseline)assert.equal(reusable.envMapIntensity,.31);
renew();assert(h.saved.has(reusable));h.high(false);assert.equal(h.saved.size,0);assert.equal(reusable.envMapIntensity,.31);assert.equal(environmentsDisposed,1);
h.dispose();assert.equal(RenderLook._cache.size,0);assert.equal(sharedMapCount,0);assert([...sharedCounts.values()].every(k=>k===0));
console.log(baseline?'REPRODUCED retired Heavy Bag materials retained by long-lived actual hall RenderLook':'PASS retired Heavy Bag material ownership released immediately, shared look and environment unchanged; reusable material re-acquired normally');
