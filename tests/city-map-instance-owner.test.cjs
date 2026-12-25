'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),baseline=process.argv[3]==='baseline';
const s=fs.readFileSync(path.join(root,'adventure/gloryland-map.js'),'utf8');
const add=s.split('\n').find(l=>l.includes('const add = (mesh, cast = true, recv = true)'));
const ba=s.indexOf('  const instance=(b,name,rough,metal)=>{'),bb=s.indexOf('\n  const a=instance(',ba);
const g=s.split('\n').find(l=>l.includes('const gond = new THREE.InstancedMesh(gg, gm, wh.N)'));
const ca=s.indexOf('  disposables.push(mat,seatMat,rodMat,pad.geometry,seats.geometry,rods.geometry,'),cb=s.indexOf('\n}',ca);
assert(add&&ba>=0&&bb>ba&&g&&ca>=0&&cb>ca);
const actualVendor=fs.readFileSync(path.join(root,'assets/vendor/three.min.js'),'utf8');
assert(actualVendor.includes('n.remove(e.instanceMatrix),null!==e.instanceColor&&n.remove(e.instanceColor)'));
const results=new Function(`
 const disposables=[],group={add(){}},W={group,disposables},pivot=group,wh={N:7},count=7;
 const calls={};
 const obj=name=>({name,dispose(){calls[name]=(calls[name]||0)+1}});
 const THREE={DynamicDrawUsage:1,MeshStandardMaterial:function(){return obj('material')},InstancedMesh:function(geometry,material){return {...obj('instance'),isInstancedMesh:true,geometry,material,updateMatrix(){},userData:{},instanceMatrix:{setUsage(){}}}}};
 const B={geometry:()=>obj('geometry')};
 ${add}
 const ordinary={...obj('ordinary'),geometry:obj('geo0'),material:obj('mat0'),updateMatrix(){}};
 const emitted=new THREE.InstancedMesh(obj('geo1'),obj('mat1'));const oldEmit=emitted.dispose;emitted.dispose=()=>{calls.emitted=(calls.emitted||0)+1};add(ordinary);add(emitted);
 ${s.slice(ba,bb)}
 const bumper=instance(B,'bumper',0,0);bumper.dispose=()=>{calls.bumper=(calls.bumper||0)+1};
 const gm=obj('gondMat'),gg=obj('gondGeo');
 ${g}
 gond.dispose=()=>{calls.gond=(calls.gond||0)+1};
 const mat=obj('carouselMat'),seatMat=obj('seatMat'),rodMat=obj('rodMat'),pad={geometry:obj('padGeo')},seats={...obj('seats'),geometry:obj('seatGeo')},rods={...obj('rods'),geometry:obj('rodGeo')};
 ${s.slice(ca,cb)}
 for(const d of disposables)d?.dispose?.();return calls;
`)();
for(const k of ['emitted','bumper','gond'])assert.equal(results[k]||0,baseline?0:1,k);
assert.equal(results.seats,1);assert.equal(results.rods,1);assert.equal(results.ordinary||0,0);
console.log(baseline?'REPRODUCED missing instanced map object disposal':'PASS each newly registered owner once; existing carousel unchanged',results);
