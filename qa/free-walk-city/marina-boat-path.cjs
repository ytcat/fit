'use strict';
// Full-cycle WebGL-free scan of the real high-tier moving sail geometry,
// including actual walking land polygons and every hull/sail vertex.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs');
const out=path.resolve(process.argv[2]||'qa/free-walk-city/out-marina');
const file='adventure/gloryland-map.js',base=process.env.MARINA_BASE||'760395bf68cd7f942e13d9e98295ce71c05a0b2e';
const src=execFileSync('git',['show',base+':'+file],{encoding:'utf8',maxBuffer:4*1024*1024});
(async()=>{
 fs.mkdirSync(out,{recursive:true}); const server=await serve(),url='http://127.0.0.1:'+server.address().port;
 const b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--disable-gpu','--disable-software-rasterizer']});
 const result={};
 try{
  const p=await b.newPage({viewport:{width:393,height:852}});
  await p.route('**/orbits.html',r=>r.fulfill({contentType:'text/html',body:'<script src="./assets/vendor/three.min.js"></script>'}));
  await p.goto(url+'/orbits.html');
  for(const phase of ['before','after']){
   await p.addScriptTag(phase==='before'?{content:src}:{url:url+'/'+file});
   result[phase]=await p.evaluate(phase=>{
    const hulls = {};
    for(const walk of [true,false]){
     const m=GlorylandMap.build(new THREE.Scene(),{walk,time:'night',quality:'high',environment:false});
     const g=m.meshes['East Quay marina boats']?.geometry,budget=g&&{triangles:g.index.count/3,
      bytes:g.index.array.byteLength+Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)};
     const land=m.layout.land, inst=m.layout.inst['sailboats moving'],sampleCount=720;
     const bin={x:m.layout.landmarks.hangar.x+6.4/3,z:m.layout.landmarks.hangar.z+5.6+.85/3};
     const pos=inst.mesh.geometry.attributes.position.array;
     const inside=(x,z)=>{let ok=false;for(let i=0,j=land.length-1;i<land.length;j=i++){
       const a=land[i],b=land[j];
       if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])ok=!ok;
     }return ok;};
     const excursion=[],paths=[],mapPos=[];
     let minSafe=Infinity,startsOnLand=0;
     const exact=inst.list.map((o,i)=>{
      const mv=o.mv, r=mv.waterRoute||mv, V=Math.sign(mv.w),M=new THREE.Matrix4();
      inst.mesh.getMatrixAt(i,M);mapPos.push([M.elements[12],M.elements[14]]);
      if(inside(M.elements[12],M.elements[14]))startsOnLand++;
      paths.push({seed:[o.x,o.z],path:r,orig:[mv.cx,mv.cz,mv.r],w:mv.w,ph:mv.ph});
      if(r.clearance!==undefined)minSafe=Math.min(minSafe,r.clearance);
      let touches=0,best;
      for(let k=0;k<sampleCount;k++){
       const f=k/sampleCount,angle=mv.ph+V*2*Math.PI*f,c=Math.cos(angle),d=Math.sin(angle);
       const cx=r.cx+c*r.r,cz=r.cz+d*r.r,heading=Math.atan2(-d*V,c*V),u=Math.cos(heading),v=Math.sin(heading);
       for(let j=0;j<pos.length;j+=3){
        const x=cx+o.s*(pos[j]*u+pos[j+2]*v),z=cz+o.s*(-pos[j]*v+pos[j+2]*u);
        if(!inside(x,z))continue;
        touches++;
        const dist=Math.hypot(x-bin.x,z-bin.z);
        if(!best||dist<best.distance)best={index:i,seed:[o.x,o.z],phase:f,seconds:f*2*Math.PI/Math.abs(mv.w),center:[cx,cz],vertex:[x,z],distance:dist};
       }
      }
      if(best)excursion.push(best);
      return touches;
     });
     let close=m.layout.marina?.boats.length??0,touched=exact.reduce((a,b)=>a+b,0);
     // Read real instance transforms just after each worst legacy phase in the same map.
     const actual=excursion.filter(x=>x.distance<12).map(d=>({...d}));
     let t=0;
     for(const e of actual.sort((a,b)=>a.seconds-b.seconds)){
      m.update(e.seconds-t); t=e.seconds;
      const M=new THREE.Matrix4();inst.mesh.getMatrixAt(e.index,M);e.runtime=[M.elements[12],M.elements[14]];
     }
     m.dispose();
     hulls[walk?'walk':'overhead']={bin,startsOnLand,close,budget,mapPos,touched,near:excursion.sort((a,b)=>a.distance-b.distance),sampleCount,craft:inst.list.length,paths,minSafe:isFinite(minSafe)?minSafe:null,actual};
    }
    return hulls;
   },phase);
   console.log(phase,JSON.stringify(Object.fromEntries(Object.entries(result[phase]).map(([k,v])=>[k,{touched:v.touched,startsOnLand:v.startsOnLand,minSafe:v.minSafe,budget:v.budget,closest:v.near.slice(0,2)}]))));
   fs.writeFileSync(path.join(out,'orbit-paths.json'),JSON.stringify(result,null,2)+'\n');
  }
  assert.equal(result.before.walk.startsOnLand,0,'legacy starts offshore, fails at later angles rather than authored mooring');
  assert.ok(result.before.walk.touched>0&&result.before.walk.near[0].distance<7,'legacy sail crosses the Docks-side land at a later phase');
  assert.ok(result.after.walk.budget?.triangles<11500&&result.after.walk.budget?.bytes<1050000);
  assert.equal(result.after.walk.touched,0,'no projected hull/rig vertex on land in full actual cycle');
  assert.equal(result.after.walk.startsOnLand,0);
  assert.equal(result.after.walk.craft,result.before.walk.craft);
  assert.ok(result.after.walk.paths.every(o=>o.path.clearance>=0&&o.path.r>0));
  assert.equal(result.after.overhead.touched,0);
  assert.deepEqual(result.after.overhead.paths,result.after.walk.paths,'walk and aerial use the same corrected paths');
  for(const k of ['walk','overhead']){
   assert.deepEqual(result.after[k].mapPos,result.before[k].mapPos,'all original spawn/initial positions preserved');
   const safe=result.before[k].paths.filter((p,i)=>Math.abs(p.path.r-result.after[k].paths[i].path.r)<.0001);
   assert.ok(safe.length>=9,'do not alter already safe offshore routes');
  }
  console.log('PASS original path penetration reproduced; 14×720 corrected full-footprint sailing poses are off land in walk and aerial, original spawns unchanged');
 }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
