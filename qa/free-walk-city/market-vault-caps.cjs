'use strict';
// Real Fair map + FreeWalk field and instanced animals; no WebGL contexts.
const assert=require('node:assert/strict');
global.THREE=require('../../assets/vendor/three.min.js');
global.window=global;global.location={search:''};
Object.defineProperty(globalThis,'navigator',{value:{deviceMemory:2},configurable:true});
const ctx=()=>new Proxy({}, {get:(_,k)=>k==='createImageData'||k==='getImageData'?((w,h)=>({data:new Uint8ClampedArray((w||1)*(h||1)*4)})):k==='measureText'?()=>({width:14}):/^create(Linear|Radial)Gradient$/.test(k)?()=>({addColorStop(){}}):()=>{}});
const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),path=require('node:path'),cp=require('node:child_process');
global.document={createElement:()=>({getContext:ctx})};
const root=path.resolve(__dirname,'../..'), file='adventure/gloryland-map.js', base='3cbaa910e5e73ebf09cfb921136319f579c1bacf';
const source=fs.readFileSync(path.join(root,file),'utf8'), before=cp.execFileSync('git',['show',base+':'+file],{cwd:root,encoding:'utf8'});
const scale=3, physical=new THREE.Vector3(), renderer={capabilities:{getMaxAnisotropy:()=>1}};
function check(src,walk,quality){
 vm.runInThisContext(src,{filename:file});const scene=new THREE.Scene();
 const map=GlorylandMap.build(scene,{quality,time:'day',walk,scale,renderer,environment:false});
 scene.updateMatrixWorld(true);
 const out=map.meshes.solid, b=map.layout.blocks.find(k=>k.kind==='markethall'), {x,z}=b;
 const fr=GlorylandMap.kit.frame(x,z,b.ang),w=b.w-1.1,d=b.d-1.5;
 const local=(u,v,w)=>{const a=fr.p(u,w);return new THREE.Vector3(a[0]*scale,v*scale,a[1]*scale);};
 const pos=out.geometry.attributes.position.array, normal=out.geometry.attributes.normal.array;
 const digest=k=>crypto.createHash('sha256').update(Buffer.from(k.buffer,k.byteOffset,k.byteLength)).digest('hex');
 const found=[];
 for(const [j,len,rad] of [[0,w+.3,d/2+.2],[1,w*.7,d/6]]){
  for(const side of [-1,1]){
   const e=side*len*.5, cc=local(e,0,0), outside=local(e+side,0,0), axis=outside.clone().sub(cc).normalize();
   const normals=[], ys=[];
   for(let i=0;i<pos.length;i+=9){
    let candidate=true;
    for(let k=0;k<9;k+=3){physical.set(pos[i+k]*scale,0,pos[i+k+2]*scale);if(Math.abs(physical.clone().sub(cc).dot(axis))>.0005||physical.distanceTo(cc)>rad*scale+.01){candidate=false;break;}}
    if(!candidate||Math.abs(axis.dot(physical.set(normal[i],normal[i+1],normal[i+2])))<.99)continue;
    const a=[pos[i+1],pos[i+4],pos[i+7]],small=Math.min(...a),high=Math.max(...a);
    if(small<2.5||high-small<.015)continue;
    normals.push(Math.round(axis.dot(physical)));ys.push(...a);
   }
   assert.equal(normals.length,j===0?14:8,'complete vault endcap fan');
   const lo=Math.min(...ys),hi=Math.max(...ys),pt=(lo+hi)/2;
   const ray=new THREE.Raycaster(local(e+side*.05,pt,0),axis.clone().negate(),0,.23);
   const eaveRay=new THREE.Raycaster(local(e+side*.05,lo-.05,0),axis.clone().negate(),0,.24);
   const eave=j===0&&map.meshes.overhead?eaveRay.intersectObject(map.meshes.overhead,false).length:0;
   found.push({side,j,normal:[...new Set(normals)],hits:ray.intersectObject(out,false).length,eave});
  }
 }
 const full={p:digest(pos),n:digest(normal),c:digest(out.geometry.attributes.color.array)};
 const marketFootprint=[b.x,b.z,b.w,b.d,b.ang];
 map.dispose();return {found,marketFootprint,full};
}
for(const quality of ['low','high']){
 const old=check(before,true,quality), next=check(source,true,quality);
 // Street detail elsewhere in town may change the shared batch size.
 // Check the actual Market Hall footprint and all four exact cap fans.
 assert.deepEqual(old.marketFootprint,next.marketFootprint);
 assert.ok(old.found.every(x=>x.normal[0]===-1&&x.hits===0),'old ceiling end caps point inside');
 assert.ok(next.found.every(x=>x.normal[0]===1&&x.hits>0),'each real walk camera end ray hits a closed outward cap');
 assert.ok(next.found.filter(x=>x.j===0).every(x=>x.eave>0),'closed fascia seats the overhang without any daylight gap');
 const oldMap=check(before,false,quality),nextMap=check(source,false,quality);
 assert.deepEqual(oldMap.full,nextMap.full,'original overhead geometry bytes unchanged');
 console.log('PASS',quality,'all four actual vaulted caps close from street directions and original map stays exact');
}
