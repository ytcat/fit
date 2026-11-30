'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),cp=require('node:child_process');
const T=require('../assets/vendor/three.min.js'),C=require('../adventure/free-walk/free-walk-core.js');
const filename='adventure/gloryland-map.js',source=fs.readFileSync(filename,'utf8');
const baseline=cp.execFileSync('git',['show','ce9162fe8341fcd826bae3e025fbc5360769c874:'+filename],{encoding:'utf8',maxBuffer:1e7});
function open(src){
 const x={THREE:T};x.window=x;
 x.document={createElement:()=>({getContext:()=>new Proxy({getImageData:(a,b,w,h)=>({data:new Uint8Array(w*h*4).fill(255)})},{get:(obj,k)=>obj[k]||(()=>{})})})};
 const p=src.lastIndexOf('root.GlorylandMap =');
 vm.runInNewContext(src.slice(0,p)+'root.qa={buildVegetation,civicPlanting,buildDistricts,layoutWorld,initProtos,Batch,seed:v=>{R=mulberry(v)},blockY:BLOCK_Y};\n'+src.slice(p),x);
 return x;
}
const current=open(source),before=open(baseline);
function fixture(x,low,walk){
 x.qa.initProtos();x.qa.seed(20261111);
 const W={group:new T.Group(),solid:new x.qa.Batch(),disposables:[],inst:{},occ:[],animated:[],NIGHT:false,walk,low,
   blocks:[27,44,61].map((x,i)=>({district:'park',kind:'park',x,z:-1,w:14,d:10,ang:0,street:3,i,j:0})),
   marketFrame:{o:[17,-24],U:[Math.cos(.06),Math.sin(.06)],Wv:[-Math.sin(.06),Math.cos(.06)]}};
 x.qa.buildVegetation(W);x.qa.civicPlanting(W);
 return W;
}
const names=W=>Object.fromEntries(W.group.children.map(m=>[m.name.replace('Market park pond ',''),m]));
for(const low of [true,false])for(const walk of [true,false]){
 const W=fixture(current,low,walk),m=names(W),base=fixture(before,low,walk);
 assert.equal(W.group.children.length,walk?6:4);
 assert.equal(m.collision.userData.fwSolid,true);
 assert.equal(m.collision.material.colorWrite,false);
 const water=m['translucent water'];assert.ok(water.material.transparent);assert.ok(.4<water.material.opacity&&water.material.opacity<.65);assert.equal(water.material.depthWrite,false);
 for(const [k,o] of Object.entries(m))if(k!=='collision') assert.equal(o.userData.fwSolid,false);
 const tri=o=>o.geometry.attributes.position.count/3;
 const count=Object.values(m).reduce((sum,o)=>sum+tri(o),0), packed=W.solid.tris;
 assert.ok(count<4700&&packed<2100,`small isolated mesh budget; count=${count}, packed=${packed}`);
 const Y=current.qa.blockY;
 m.collision.geometry.computeBoundingBox();water.geometry.computeBoundingBox();
 const b=m.collision.geometry.boundingBox,w=water.geometry.boundingBox;assert.ok(b.max.y>w.max.y+.105);
 assert.ok(b.min.x>41.6&&b.max.x<46.4&&b.min.z> -2.7&&b.max.z<.7);
 assert.ok(m['stone basin and planted shallows'].geometry.boundingSphere.radius<3);
 if(walk){
  const fish=m['koi 1'],origin=fish.position.clone();W.animated[0](2.1);
  assert.ok(fish.position.distanceTo(origin)>.4);
  for(let i=0;i<=200;i++){W.animated[0](i*.1);for(const o of [fish,m['koi 2']]){assert.ok(o.position.y<Y+.255);assert.ok(o.position.y>Y+.14);assert.ok(Math.abs(o.position.x-44)<1.3&&Math.abs(o.position.z+1)<.66);}}
 }
 // Original random call order gives identical tree positions/scales and people outside the changed plaza.
 const unmodified=v=> v.x<20||v.x>68||v.z< -6||v.z>4;
 for(const k of ['trees','people'])assert.equal(JSON.stringify(W.inst[k].filter(unmodified)),JSON.stringify(base.inst[k].filter(unmodified)));
 // Confirm actual solid geometry blocks the water, but still has a four-way walk around the basin at phone scale.
 const S=3, x0=117,z0=-19,cell=.32,nx=94,nz=102,H=C.heightRaster({x0,z0,cell,nx,nz});
 const r=(a,b,c)=>H.triangle(...a,...b,...c);r([116,Y*S,-20],[150,Y*S,-20],[150,Y*S,15]);r([116,Y*S,-20],[150,Y*S,15],[116,Y*S,15]);
 for(const geo of [m.collision.geometry,W.solid.geometry()]){
  const p=geo.attributes.position.array;
  for(let i=0;i<p.length;i+=9)r([...p.slice(i,i+3)].map(v=>v*S),[...p.slice(i+3,i+6)].map(v=>v*S),[...p.slice(i+6,i+9)].map(v=>v*S));
 }
 const walkable=C.walkGrid(H.heights,nx,nz,{step:.32,sea:.15,seeds:[0],erode:1});
 const g=C.grid({x0,z0,cell,nx,nz,heights:H.heights,walk:walkable});
 assert.equal(g.allowed(132,-3),false,'no walking through water');
 const corners=[[41.55,-3.3],[46.45,-3.3],[46.45,1.3],[41.55,1.3]];
 for(let i=0;i<4;i++){
  const a=corners[i].map(v=>v*S),b=corners[(i+1)%4].map(v=>v*S);
  const st={x:a[0],z:a[1],ry:0,dist:0},dx=b[0]-a[0],dz=b[1]-a[1];
  for(let j=0;j<220;j++)g.move(st,dx/8,dz/8,8/220);
  assert.ok(Math.hypot(st.x-b[0],st.z-b[1])<.1,`walk bypass segment ${i}`);
 }
 console.log({low,walk,pondTriangles:count,benchTriangles:packed,meshCount:W.group.children.length});
}
