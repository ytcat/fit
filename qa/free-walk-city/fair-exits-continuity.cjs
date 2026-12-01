'use strict';
const assert=require('node:assert/strict');
global.THREE=require('../../assets/vendor/three.min.js');
global.window=global;global.location={search:''};
Object.defineProperty(globalThis,'navigator',{value:{deviceMemory:2},configurable:true});
const ctx=()=>new Proxy({}, {get:(_,k)=>k==='createImageData'||k==='getImageData'?((w,h)=>({data:new Uint8ClampedArray((w||1)*(h||1)*4)})):k==='measureText'?()=>({width:14}):/^create(Linear|Radial)Gradient$/.test(k)?()=>({addColorStop(){}}):()=>{}});
global.document={createElement:()=>({getContext:ctx})};
global.FreeWalkCore=require('../../adventure/free-walk/free-walk-core.js');
global.ArenaSets=require('../../arena-sets.js');
const fs=require('node:fs'),cp=require('node:child_process'),vm=require('node:vm'),crypto=require('node:crypto');
const file='adventure/gloryland-map.js',source=fs.readFileSync(file,'utf8');
const older=cp.execFileSync('git',['show',(process.env.GOTR_EXIT_BASE||'0cb6dbe0b36cd91d187de2358c7eeae2831ab009')+':'+file],{encoding:'utf8'});
const renderer={domElement:{height:852},capabilities:{getMaxAnisotropy:()=>1}}, sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function fingerprints(time){
 const map=GlorylandMap.build(new THREE.Scene(),{quality:'low',time,renderer,environment:false});
 const res=[];
 map.group.traverse(o=>{if(!o.geometry)return;const b=[];for(const a of Object.values(o.geometry.attributes))b.push(sha(a.array));if(o.isInstancedMesh){b.push(sha(o.instanceMatrix.array));if(o.instanceColor)b.push(sha(o.instanceColor.array));}res.push([o.name,b]);});
 map.dispose();return res;
}
for(const time of ['day','night']){
 vm.runInThisContext(older);const baseline=fingerprints(time);
 vm.runInThisContext(source);assert.deepEqual(fingerprints(time),baseline,'all overhead meshes, instances and coloring remain byte-equal');
 require('../../adventure/free-walk/free-walk-town.js');
 const t=FreeWalkTown.build({renderer,time,quality:'low',defer:true}),{grid,map,S}=t,{gates,lanes,crossings,bollards}=map.layout.fairCirculation;
 const held=(path,r=0)=>{
   for(let i=1;i<path.length;i++){
    const [[x,z],[u,v]]=path.slice(i-1,i+1),span=Math.hypot(u-x,v-z), nx=-(v-z)/span,nz=(u-x)/span;
    const a={x:x*S+nx*r,z:z*S+nz*r,ry:0,dist:0,walking:false},tx=u*S+nx*r,tz=v*S+nz*r;
    const n=Math.ceil(span*S/.08), dx=(tx-a.x)*30/n,dz=(tz-a.z)*30/n;
    assert.ok(grid.allowed(a.x,a.z),'clear path origin '+[x,z,r]);
    for(let j=0;j<n;j++)grid.move(a,dx,dz,1/30,t.blocked);
    assert.ok(Math.hypot(a.x-tx,a.z-tz)<.16,'uninterrupted walking '+[x,z,u,v,r,a.x/S,a.z/S]);
   }
 };
 for(const g of gates)held(g.path);
 for(const a of crossings)held(a);
 for(const a of lanes.slice(-1))held(a);
 held([[86,2],[86,5.43]],-.50);held([[86,2],[86,5.43]],.50);
 const mesh=map.group.getObjectByName('Fair continuous pedestrian pavers'),p=mesh.geometry.attributes.position.array;
 assert.ok(p.length/9<60000,'phone pavers budget');
 for(let i=0;i<p.length;i+=3){
   const x=p[i],z=p[i+2];
   assert.ok(!(x>102.84&&x<106.16&&z>-41.96&&z<3.96),'east traffic road has no pavers');
   assert.ok(!(x>67&&x<106&&z>5.54&&z<8.46),'Neon crossing has no pavers over asphalt');
 }
 const hit=(x,z,bedsOnly=false)=>{
  let n=0;
  for(let k=0;k<p.length;k+=9){
   if(bedsOnly&&Math.abs(p[k+1]-.408)>.0001)continue;
   const a=(x-p[k])*(p[k+5]-p[k+2])-(z-p[k+2])*(p[k+3]-p[k]);
   const b=(x-p[k+3])*(p[k+8]-p[k+5])-(z-p[k+5])*(p[k+6]-p[k+3]);
   const c=(x-p[k+6])*(p[k+2]-p[k+8])-(z-p[k+8])*(p[k]-p[k+6]);
   if(a>1e-7&&b>1e-7&&c>1e-7||a<-1e-7&&b<-1e-7&&c<-1e-7)n++;
  }return n;
 };
 for(const g of gates)for(let i=1;i<g.path.length;i++){
   const [[x,z],[u,v]]=g.path.slice(i-1,i+1);
   for(let k=.13;k<.99;k+=.19){
     assert.equal(hit(x+(u-x)*k,z+(v-z)*k,true),1,g.id+' continuous non-overlapping mortar');
   }
 }
 assert.ok(bollards.every(([x,z])=>hit(x,z)===0),'no short bollard remains in the stone walking corridor');
 for(const k of ['trees','pines','bushes'])for(const {x,z} of map.layout.inst[k]?.list||[]){
   if(x<70||x>109||z<-36||z>8)continue;
   assert.equal(hit(x,z),0,'no vegetation standing in the new footway');
 }
 console.log('PASS real',time,'4 marked roadway crossings, 4 gates, outside connected footways, no tree/bollard blockage, single pavers and overhead identity;',p.length/9,'triangles');
 t.destroy();
}
