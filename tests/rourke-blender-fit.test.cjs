'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),zlib=require('node:zlib');
global.THREE=require('../assets/vendor/three.min.js');global.window=global;
global.document={createElement:()=>({getContext:()=>new Proxy({},{get:(_,k)=>k==='createImageData'?((w,h)=>({data:new Uint8ClampedArray(w*h*4)})):()=>{}})})};
for(const f of ['boxing-routines.js','avatar-anatomy.js','avatar-detail.js','boxing-footwear.js','boxing-coach-v2.js','adventure/story/paws.js','adventure/story/story-cast.js','adventure/story/cast-market.js','adventure/story/cast-docks.js','adventure/story/dream-pose.js'])vm.runInThisContext(fs.readFileSync(f,'utf8'),{filename:f});
const data=JSON.parse(fs.readFileSync('assets/models/coach-surface-v2.json'));
const bytes=fs.readFileSync('assets/characters/rourke/rourke-fit.bin.gz');
assert.ok(bytes.length<550000,'optional download budget');
const raw=Uint8Array.from(zlib.gunzipSync(bytes)).buffer;
const actor=()=>new LionCoach(data,{species:'lion',cast:StoryCast.defs.rourke}),stock=actor(),next=actor(),fn=StoryCast.docks.installFit;
const orig=stock.skin.geometry.attributes.position.clone(),ix=stock.skin.geometry.index;
assert.notEqual(stock,next);assert.notEqual(stock.skin.geometry,next.skin.geometry);
const pose=(m,t,move,mirrored)=>{m.root.scale.x=mirrored?-1:1;m.root.position.set(1.17,0,-.66);m.root.rotation.y=.71;
 if(move==='walk')DreamPose.civil(m,{t,dist:t*1.33,walk:1,speed:1.33,look:{yaw:.34,pitch:.1}});
 else m.update(t,move,'one_two',{simulationTime:t,power:1.1,guardCover:1});
 m.root.updateMatrixWorld(true);
};
pose(stock,.38,'rear_hook',true);pose(next,.38,'rear_hook',true);
const stockProfile=DreamPose.profile(next),oldInverses=next.skeleton.boneInverses.map(b=>b.toArray());
assert.equal(fn(next,new ArrayBuffer(24)),false);
assert.equal(fn(next,raw.slice(0,-3)),false);
assert.equal(next.castDockFit,undefined);
assert.deepEqual(next.skeleton.boneInverses.map(b=>b.toArray()),oldInverses);
assert.ok(fn(next,raw));assert.equal(fn(next,raw),false);
assert.notEqual(DreamPose.profile(next),stockProfile,'refresh the clearance profile after late fit');
assert.deepEqual(next.skeleton.boneInverses.map(b=>b.toArray()),oldInverses,'late install does not change bind');
const g=next.skin.geometry,p=g.attributes.position,c=next.castDockFit.patch;
assert.equal(p.count,orig.count);assert.deepEqual(g.index.array,ix.array);assert.ok(next.castDockFit.triangles<2200);assert.equal(c.castShadow,false);
assert.equal(c.material.skinning,true);assert.equal(c.skeleton,next.skeleton);
assert.ok(c.bindMatrix.equals(next.skin.bindMatrix));assert.equal(c.userData.storyPart,true);
const cp=c.geometry.attributes.position,cw=c.geometry.attributes.skinWeight,ci=c.geometry.attributes.skinIndex,cix=c.geometry.index.array;
const at=i=>new THREE.Vector3().fromBufferAttribute(cp,i);
for(let i=0;i<cix.length;i+=3)for(let k=0;k<3;k++){
 const a=cix[i+k],b=cix[i+(k+1)%3];
 assert.ok(at(a).distanceTo(at(b))<.053,'no trim edge spans disconnected cloth');
 if(cp.getY(a)>.215)continue;
 for(let j=0;j<4;j++){
  if(cw.array[4*a+j]<.004)continue;
  const bone=next.bones[ci.array[4*a+j]].name,side=cp.getX(a)<0?'L':'R';
  assert.ok(!/^(foot|knee|thigh)[LR]$/.test(bone)||bone.endsWith(side),'cuff stays on its own skeletal boot: '+bone);
 }
}
let changed=0,max=0,minG=1,over=0,materialOver=0,maxClearance=0;
for(let i=0;i<p.count;i++){
 const d=Math.hypot(p.getX(i)-orig.getX(i),p.getY(i)-orig.getY(i),p.getZ(i)-orig.getZ(i));
 if(orig.getY(i)>=1.763||orig.getY(i)<=.115||Math.abs(orig.getX(i))>=.651)assert.equal(d,0,'head, boot and claw sockets untouched');
 if(d>1e-6)changed++;max=Math.max(d,max);
}
assert.ok(changed>52000&&max<.058,'real change, bounded displacement: '+changed+' / '+max);
const I=g.index.array,fp=new THREE.Vector3(),fq=fp.clone(),fr=fp.clone(),dp=fp.clone(),dq=fp.clone(),dr=fp.clone();
for(let t=0;t<I.length;t+=3){
 const [a,b,c0]=[I[t],I[t+1],I[t+2]];
 fp.fromBufferAttribute(orig,a);fq.fromBufferAttribute(orig,b).sub(fp);fr.fromBufferAttribute(orig,c0).sub(fp);fq.cross(fr);
 dp.fromBufferAttribute(p,a);dq.fromBufferAttribute(p,b).sub(dp);dr.fromBufferAttribute(p,c0).sub(dp);dq.cross(dr);
 const area=fq.length(),area1=dq.length();if(area<1e-8)continue;
 if(area1>1e-8&&fq.dot(dq)<0){over++;if(area>2e-6)materialOver++;}
 if(area1<1e-8)continue;minG=Math.min(minG,area1/area);
}
assert.ok(materialOver===0&&over<=20,'no material triangle inversion introduced: '+over);
for(const mirror of [true,false])for(const move of ['guard','walk','jab','cross','hook','rear_hook','uppercut','rear_uppercut','roll','slip'])for(let k=0;k<8;k++){
 pose(stock,k*.103,move,mirror);pose(next,k*.103,move,mirror);
 for(let j=0;j<stock.bones.length;j++){
  const a=stock.bones[j].matrixWorld.elements,b=next.bones[j].matrixWorld.elements,n=stock.bones[j].name;
  if(move==='walk'&&/^(arm|elbow|hand)[LR]$/.test(n)){
   const d=Math.hypot(a[12]-b[12],a[13]-b[13],a[14]-b[14]);
   maxClearance=Math.max(maxClearance,d);assert.ok(d<.075,'civil arm clearance '+n+': '+d);
  }else assert.ok(a.every((x,i)=>Math.abs(x-b[i])<1e-5),move+' pose parity, '+n);
 }
}
assert.ok(fs.readFileSync('offline-manifest.json','utf8').includes('rourke-fit.bin.gz?v=2026120303'));
console.log('PASS Blender Rourke geometry, fallback and 160 late-bound rig poses',JSON.stringify({changed,max,over,minG,maxClearance,trimTriangles:next.castDockFit.triangles,downloadBytes:bytes.length}));
