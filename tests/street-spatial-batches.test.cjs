'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const THREE=global.THREE=require('../assets/vendor/three.min.js'); global.window=global;
const ctx2d=()=>new Proxy({}, {get:(_,k)=>k==='createImageData'||k==='getImageData'?((w,h)=>({data:new Uint8ClampedArray((w||1)*(h||1)*4)})):k==='measureText'?(()=>({width:10})): /^create(Linear|Radial)Gradient$|^createPattern$/.test(k)?(()=>({addColorStop(){}})):(()=>{})});
global.document={createElement:()=>({getContext:ctx2d})};
require('../adventure/gloryland-map.js');
require('../adventure/free-walk/free-walk-town.js');
const names=['trees','pines','bushes','palms'];
const slots=mesh=>{
 const m=new THREE.Matrix4(), c=new THREE.Color();
 return Array.from({length:mesh.count},(_,i)=>{
  mesh.getMatrixAt(i,m);if(mesh.instanceColor)mesh.getColorAt(i,c);
  return JSON.stringify([m.toArray(),mesh.instanceColor?c.toArray():null]);
 });
};
const get=(s,names)=>s.group.children.filter(x=>names.includes(x.name)&&x.isInstancedMesh);
function submit(group, objects, camera) {
 group.updateMatrixWorld(true);camera.updateMatrixWorld(true);
 const f=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
 let triangles=0,calls=0;
 for(const o of objects){if(!o.visible||o.frustumCulled&&!f.intersectsObject(o))continue;calls++;triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)*o.count/3;}
 return {calls,triangles};
}
test('walking city uses real bounds without losing foliage, source slots or unchunked navigation/overhead geometry',()=>{
 const scene=new THREE.Scene(),map=GlorylandMap.build(scene,{quality:'low',walk:true,scale:3,time:'night'});
 const overhead=GlorylandMap.build(new THREE.Scene(),{quality:'low',time:'night'});
 const targets=[...get(map,names)], before=targets.flatMap(slots).sort(), overview=get(overhead,names);
 const untouched=map.group.children.filter(o=>!targets.includes(o));
 const cams=[];
 for(const [x,z] of [[107,-115],[82,-32],[130,78],[-180,95]]) {
   const perspective=new THREE.PerspectiveCamera(53,393/852,.1,260);
   perspective.position.set(x,3,z);
   for(const d of [0,Math.PI/2,Math.PI,Math.PI*1.5]) {
     const c=perspective.clone();c.lookAt(x+Math.sin(d)*100,1,z+Math.cos(d)*100);cams.push(c);
   }
 }
 const shadow=new THREE.OrthographicCamera(-38,38,38,-38,5,260);
 shadow.position.set(127,97,-100);shadow.lookAt(107,0,-115);
 const base=cams.map(c=>submit(map.group,targets,c));
 const oldShadow=submit(map.group,targets,shadow);
 const chunk=FreeWalkTown.tileVegetation(map);
 const newParts=get(map,names), after=newParts.flatMap(slots).sort();
 a.ok(chunk.batches>8);
 a.deepEqual(before,after);
 a.deepEqual(untouched,map.group.children.filter(o=>!newParts.includes(o)));
 a.deepEqual(get(overhead,names),overview);
 for(const piece of newParts) {
   const owner=map.layout.inst[piece.name].mesh, m=new THREE.Matrix4();
   a.equal(piece.geometry.attributes.position,owner.geometry.attributes.position,'no duplicate source vertex buffer');
   a.equal(piece.castShadow,owner.castShadow);
   a.equal(piece.receiveShadow,owner.receiveShadow);
   for(let i=0;i<piece.count;i++){
     piece.getMatrixAt(i,m);
     const s=owner.geometry.boundingSphere.clone().applyMatrix4(m);
     if(s.radius>0)a.ok(s.center.distanceTo(piece.geometry.boundingSphere.center)+s.radius<=piece.geometry.boundingSphere.radius+.0001);
   }
 }
 const ab=cams.map((c,i)=>[base[i],submit(map.group,newParts,c)]);
 const nowShadow=submit(map.group,newParts,shadow);
 a.ok(ab.every(([b,n])=>n.triangles<b.triangles));
 a.ok(nowShadow.triangles<oldShadow.triangles);
 const src=map.layout.inst.trees.mesh, old=new THREE.Matrix4();
 src.getMatrixAt(0,old);src.setMatrixAt(0,new THREE.Matrix4().makeScale(0,0,0));
 a.notDeepEqual(newParts.flatMap(slots).sort(),before);
 src.setMatrixAt(0,old);a.deepEqual(newParts.flatMap(slots).sort(),before);
 chunk.dispose();a.deepEqual(new Set(get(map,names)),new Set(targets));chunk.dispose();
 console.log('exact r128 foliage submission',JSON.stringify({batches:chunk.batches,ab,shadow:[oldShadow,nowShadow]}));
 overhead.dispose();map.dispose();
});
