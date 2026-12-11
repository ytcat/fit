'use strict';
// Artifact fallback only: actual source geometry and matching camera/materials
// without player/fighter/UI, not a Playwright/player-flow substitute.
const fs=require('node:fs'),path=require('node:path');
const T=require('../../assets/vendor/three.min.js'); const v=(...x)=>new T.Vector3(...x);
const makeMat=p=>{const m=new T.MeshStandardMaterial(p);m.color.convertSRGBToLinear();return m;};
function exact(dir){
 const src=fs.readFileSync(path.join(dir,'fight-arena.js'),'utf8'),ring=new T.Group();
 const a={
  dark:makeMat({color:0x1b2532,roughness:.64,metalness:.3}),
  leather:makeMat({color:0x813432,roughness:.57}),
  accent:makeMat({color:0xe2bc76,roughness:.56,metalness:.15}),
  mesh(p,g,m,point){const o=new T.Mesh(g,m);o.position.copy(point);p.add(o);return o;},
  rod(p,start,end,r,m=this.dark){const d=end.clone().sub(start);const o=this.mesh(p,new T.CylinderGeometry(r,r,d.length(),16),m,start.clone().add(end).multiplyScalar(.5));o.quaternion.setFromUnitVectors(v(0,1,0),d.normalize());return o;}
 };
 const start=src.indexOf('   // Raised canvas and apron'),last=src.indexOf('   window.GymDetails',start);
 const livery=src.indexOf(' function ringLivery()'),definition=src.indexOf(' function ringCornerFittings()'),end=src.indexOf(' window.FightArena=FightArena;');
 Function('THREE','V','arena',src.slice(start,last)+src.slice(definition<0?livery:definition,end)).call({ring},T,v,a);
 // Known GymDetails rope material palette. Junction shapes come from module above.
 for(const n of ring.children){if(n.geometry?.parameters?.radiusTop===.012){const y=n.position.y;
   n.material=makeMat({color:y>1.1?0xa5313b:y>.8?0xd1d7de:y>.5?0x315a79:0xd1d7de,roughness:.89});}}
 ring.updateMatrixWorld(true);return ring.children.map(n=>{
  const g=n.geometry,p=g.attributes.position,c=g.attributes.color,P=[];
  for(let i=0;i<p.count;i++){const q=v().fromBufferAttribute(p,i).applyMatrix4(n.matrixWorld);P.push([q.x,-q.z,q.y]);}
  return {p:P,ids:g.index?Array.from(g.index.array):Array.from({length:p.count},(_,i)=>i), colors:c&&Array.from(c.array),color:n.material.color.toArray(),rough:n.material.roughness,metal:n.material.metalness};
 });
}
fs.writeFileSync(process.argv[3],JSON.stringify(exact(process.argv[2])));
