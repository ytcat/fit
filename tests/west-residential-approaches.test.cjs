'use strict';
const assert=require('node:assert/strict');
global.THREE=require('../assets/vendor/three.min.js');
global.window=global;global.location={search:''};
global.document={createElement:()=>({getContext:()=>new Proxy({},{
 get:(_,k)=>k==='createImageData'||k==='getImageData'?((w,h)=>({data:new Uint8ClampedArray((w||1)*(h||1)*4)})):
 k==='measureText'?()=>({width:14}):/^create(Linear|Radial)Gradient$/.test(k)?()=>({addColorStop(){}}):()=>{}
})})};
global.FreeWalkCore=require('../adventure/free-walk/free-walk-core.js');
global.ArenaSets=require('../arena-sets.js');
require('../adventure/gloryland-map.js');
require('../adventure/free-walk/free-walk-town.js');

for(const time of ['morning','night']){
 const town=FreeWalkTown.build({renderer:{domElement:{height:852},capabilities:{getMaxAnisotropy:()=>1}},
   time,quality:'low',defer:true,continuousTraffic:false});
 try{
  const {grid:g,map,S}=town;
  const blocks=map.layout.blocks.filter(b=>b.district==='suburb'&&b.x<0);
  const paths=blocks.flatMap(b=>b.frontPaths||[]);
  assert.ok(paths.length>=24&&blocks.some(b=>!b.frontPaths?.length),'continuous western paths on safe parcels only');
  assert.ok(paths.every(p=>p.western),'western paths are separately reviewable');
  const trees=['trees','pines','bushes'].flatMap(k=>map.layout.inst[k]?.list||[]);
  const y=map.layout.blockY*S;
  const trim=town.scene.getObjectByName('Park paving edging');
  assert.ok(trim&&!trim.userData.fwSolid,'paving and stone surrounds are batched decorative meshes');
  let sampled=0;
  for(const {a:aa,b:bb} of paths){
   const a=aa.map(v=>v*S),b=bb.map(v=>v*S),length=Math.hypot(a[0]-b[0],a[1]-b[1]);
   const dir=b.map((v,j)=>(v-a[j])/length);
   assert.ok(length>.305*S,'avoid a tiny path at houses already on their curb');
   assert.ok(!trees.some(t=>{
    if(t.retiredParkTree)return false;
    const dx=t.x*S-a[0],dz=t.z*S-a[1],f=Math.max(0,Math.min(length,dx*dir[0]+dz*dir[1]));
    return Math.hypot(dx-f*dir[0],dz-f*dir[1])<.27*S;
   }),'no generated trunk on the actual approach');
   for(let step=0;step<=8;step++)for(const side of [-.20,0,.20]){
    // Allow the 0.5 m grid cells and the player envelope before the closed, non-interactive facade.
    const d=Math.max(0,length-(side?1.35:1.25))*step/8,x=a[0]+d*dir[0]+side*dir[1],z=a[1]+d*dir[1]-side*dir[0];
    assert.ok(g.allowed(x,z)&&Math.abs(g.height(x,z)-y)<.055,`${time}: step ${step} at ${x},${z} must stay on the raised walkway`);
    sampled++;
   }
  }
  console.log(`${time}: ${paths.length} west approaches, ${sampled} cross-section probes`);
 }finally{town.destroy();}
}
