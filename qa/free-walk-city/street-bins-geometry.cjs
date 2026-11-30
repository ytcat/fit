'use strict';
// Real city field, legacy pedestrian updates and bins; no WebGL contexts.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
global.THREE=require('../../assets/vendor/three.min.js');
global.window=global;global.location={search:''};
Object.defineProperty(globalThis,'navigator',{value:{deviceMemory:2},configurable:true});
const ctx=()=>new Proxy({}, {get:(_,k)=>k==='createImageData'||k==='getImageData'?((w,h)=>({data:new Uint8ClampedArray((w||1)*(h||1)*4)})):k==='measureText'?()=>({width:14}):/^create(Linear|Radial)Gradient$/.test(k)?()=>({addColorStop(){}}):()=>{}});
global.document={createElement:()=>({getContext:ctx})};
global.ArenaSets=require('../../arena-sets.js');
global.FreeWalkCore=require('../../adventure/free-walk/free-walk-core.js');
for(const file of ['gloryland-map.js','story/dog-walker.js','story/street-life.js','free-walk/street-bins.js'])require('../../adventure/'+file);
// Expose the existing adopted loop and to seed one of the real pooled walkers;
 // no motion changes or public test controls in the production module.
 const source=fs.readFileSync(require.resolve('../../adventure/free-walk/free-walk-town.js'),'utf8');
 const marker='return { scene, map, grid, cameraCover,';
 assert.ok(source.includes(marker));
 const place='if(streetBins.length)C.blockDiscs';
 assert.ok(source.includes(place));
 vm.runInThisContext(source.replace(place,'const beforeBinsWalk=walk.slice();'+place)
 .replace(marker,`return { binsWalkerAudit:{loops,loopAt,walkers,walk,beforeBinsWalk,seed(loop,d,dir,w){const m=w?.m||pool.pop();
  const p=loopAt(loop,d),v={m,loop,d,v:dir,ph:0,side:0,wait:0,x:p.x,z:p.z};m.visible=true;
  if(w){Object.assign(w,v);return w;}walkers.push(v);return v;}}, scene, map, grid, cameraCover,`));
 const renderer={domElement:{height:852},capabilities:{getMaxAnisotropy:()=>1}},run=time=>FreeWalkTown.build({renderer,time,quality:'low',defer:true});
for (const time of ['day','night']){
 const mount=FreeWalkStreetBins.mount,plan=FreeWalkStreetBins.plan;
 let scored=null;
 FreeWalkStreetBins.plan=(...a)=>{
  const result=plan(...a),[layout,G]=a;
  scored=result.map(r=>[r,G.allowed(r.x,r.z)]);
  return result;
 };
 const town=run(time),G=town.grid;
 FreeWalkStreetBins.plan=plan;
 const group=town.scene.getObjectByName('walk public litter bins'),entries=group?.userData.bins||[];
 const counts={};for(const a of entries)counts[a.district]=(counts[a.district]||0)+1;
 console.log(time,counts,entries.map(a=>[a.district,a.x.toFixed(1),a.z.toFixed(1)]).join(' '));
 assert.ok(entries.length>=20&&entries.length<=42);
 assert.ok(Object.keys(counts).length>=5);
 assert.equal(scored.length,entries.length);assert.ok(scored.every(([r,open])=>open&&!G.allowed(r.x,r.z)));
 const go=(a,k)=>{
  const start={x:a.x+a.n*k-2.1*a.u,z:a.z+a.m*k-2.1*a.v,ry:0,dist:0,walking:false};
  const end=[a.x+a.n*k+2.1*a.u,a.z+a.m*k+2.1*a.v];
  for(let i=0;i<63;i++)G.move(start,a.u*2,a.v*2,1/30,town.blocked);
  return Math.hypot(start.x-end[0],start.z-end[1])<.14;
 };
 for(const a of entries){
  const {x,y,z}=a;
  assert.ok(Math.abs(G.top(x,z)-y)<.001);
  for(const k of [1.15,1.67,2.19])assert.ok(go(a,k), 'continuous furniture bypass '+JSON.stringify([a,k]));
  assert.ok(Object.values(town.targets).every(t=>Math.hypot(t.x-x,t.z-z)>=7.59));
 }
 const tally=group.children.reduce((tri,m)=>tri+m.geometry.attributes.position.count/3*m.count,0);
 const audit=town.binsWalkerAudit,candidates=[];
 for(const a of entries)for(const loop of audit.loops){
   let run=0;
   loop.pts.forEach(([x,z],i)=>{
     const [u,v]=loop.pts[(i+1)%loop.pts.length],vx=u-x,vz=v-z,len=Math.hypot(vx,vz);
     const f=Math.max(0,Math.min(1,((a.x-x)*vx+(a.z-z)*vz)/(len*len)));
     const d=Math.hypot(x+vx*f-a.x,z+vz*f-a.z);
     candidates.push({a,loop,d,at:run+f*len,f,len});run+=len;
   });
 }
 assert.ok(candidates.length>0);
 assert.ok(Math.min(...candidates.map(c=>c.d))>=1.82);
 // Start the real skeleton several metres before a nearby furniture station,
 // keep the player ahead at one shoulder and force a normal sidestep.
 const options=candidates.filter(r=>r.f*r.len>3.2&&(1-r.f)*r.len>3.2&&r.d<3.8).sort((a,b)=>a.d-b.d);
 assert.ok(options.length>0,'need a close inspected walker loop');
 const activeMask=audit.walk.slice(),cam=new THREE.PerspectiveCamera();let w=null,continuous=null;
 const pass=(best,mask)=>{
   audit.walk.set(mask);w=audit.seed(best.loop,best.at-2.4,1,w);
   let maxSlip=0,minClear=Infinity,peakSide=0;const route=[];
   for(let i=0;i<310;i++){
     const q=audit.loopAt(w.loop,w.d),sx=Math.sin(q.ry),sz=Math.cos(q.ry);
     const dx=best.a.x-q.x,dz=best.a.z-q.z,binSide=dx*sz-dz*sx,sgn=Math.sign(binSide)||1;
     const p={x:q.x+.5*sx-.36*sgn*sz,z:q.z+.5*sz+.36*sgn*sx};
     const ox=w.x,oz=w.z;town.update(1/30,p,cam);
     if(Math.abs(w.d-best.at)<1.20)maxSlip=Math.max(maxSlip,Math.hypot(w.x-ox,w.z-oz));
     peakSide=Math.max(peakSide,Math.abs(w.side||0));route.push([w.x,w.z]);
     for(const a of entries)minClear=Math.min(minClear,Math.hypot(w.x-a.x,w.z-a.z));
   }
   return {planned:best.d,progress:w.d-best.at,minClear,peakSide,maxSlip,route};
 };
 for(const a of options.slice(0,15)){
   const original=pass(a,audit.beforeBinsWalk),after=pass(a,activeMask);
   assert.deepEqual(after.route,original.route,'bins alter none of the NPC actual walker probes');
   assert.ok(after.peakSide>.70&&after.progress>0&&after.minClear>.62,'sidestep passes outside the real bin body');
   if(after.maxSlip<.25){const {route,...proof}=after;continuous=proof;break;}
 }
 assert.ok(continuous,'need one continuous real near-bin sidestep');
 console.log(time,'NPC sidestep proof',JSON.stringify(continuous));
 assert.equal(group.children.length,3);assert.ok(tally<17000);console.log('draws/triangles',group.children.length,tally);
 town.destroy();assert.ok(!town.scene.getObjectByName('walk public litter bins'));
}
