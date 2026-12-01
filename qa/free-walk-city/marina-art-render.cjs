'use strict';
// Matched real FreeWalkTown renders, same camera, clock and deterministic town.
// Then ensure layouts, height field and original aerial fingerprint match live.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs');
const out=path.resolve(process.argv[2]||'qa/free-walk-city/out-marina'),filename='adventure/gloryland-map.js';
const baseline=process.env.MARINA_BASE||'760395bf68cd7f942e13d9e98295ce71c05a0b2e';
const old=execFileSync('git',['show',baseline+':'+filename],{encoding:'utf8',maxBuffer:4*1024*1024});
const scripts=['assets/vendor/three.min.js',filename,'adventure/story/story-sets.js','adventure/free-walk/free-walk-look.js','adventure/free-walk/free-walk-core.js','adventure/free-walk/free-walk-sets.js','adventure/free-walk/shore-angler.js','adventure/free-walk/free-walk-town.js'];
const dockPass=process.env.MARINA_DOCK_ANGLE==='1';
const shots=dockPass?{'dock-route':[[-8.24,1.77,49.67],[-9.26,1.10,53.14]],'door-bin':[[-4.55,1.68,50.10],[-9.07,1.14,52.47]]}:{oblique:[[20.8,1.87,42.05],[25.32,.24,47.2]],
  detail:[[22.76,1.38,44.2],[25.53,.36,46.55]],
  sails:[[23.2,1.77,46.25],[27.84,1.03,48.20]]};
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const s=await serve(),url='http://127.0.0.1:'+s.address().port;
 const b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const report={};
 try{
  for(const phase of ['before','after'])for(const time of (dockPass?['night']:['day','night'])){
   const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'}),errors=[];
   try{
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(/THREE.WebGLProgram.*Error/.test(m.text()))errors.push(m.text());});
    await p.route('**/marina-fixture.html',r=>r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width,initial-scale=1">'}));
    if(phase==='before')await p.route('**/adventure/gloryland-map.js*',r=>r.fulfill({contentType:'text/javascript',body:old}));
    await p.goto(url+'/marina-fixture.html');
    for(const script of scripts)await p.addScriptTag({url:url+'/'+script});
    const result=await p.evaluate(async ({time,shots,dockPass})=>{
     const R=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
     R.setSize(393,852);R.outputEncoding=THREE.sRGBEncoding;R.toneMapping=THREE.ACESFilmicToneMapping;
     const town=FreeWalkTown.build({renderer:R,time,quality:dockPass?'high':'low',lang:'en',defer:true}),M=town.map,S=town.S;
     const hash=async buf=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),x=>x.toString(16).padStart(2,'0')).join('');
     const collision=await Promise.all([town.grid.walk,town.grid.heights,M.meshes.solid.geometry.attributes.position.array].map(hash));
     const spec=o=>[o.x,o.y,o.z,o.s,o.ry,o.color];
     const near={
      boats:(M.layout.marina?.boats||M.layout.inst.boats.list.filter(o=>o.x<25&&o.x>23)).map(spec),
      sailboats:(M.layout.marina?.sailboats||M.layout.inst.sailboats.list.filter(o=>o.x===27.5)).map(spec)
     };
     const far=[M.layout.inst.boats.list.filter(o=>o.x>=25||o.x<=23).map(spec),M.layout.inst['sailboats moving'].list.map(spec)];
     const mesh=M.meshes['East Quay marina boats'],geo=mesh?.geometry;
     const attributes=geo&&Object.values(geo.attributes);
     const art=geo?{draw:1,triangles:(geo.index?.count||geo.attributes.position.count)/3,bytes:attributes.reduce((n,a)=>n+a.array.byteLength,geo.index?.array.byteLength||0),
      invalid:attributes.some(a=>a.array.some(n=>!Number.isFinite(n))),fwSolid:mesh.userData.fwSolid}:null;
     const c=new THREE.PerspectiveCamera(49,393/852,.06,520),frames={},counts={};
     const boatBatch=M.layout.inst['sailboats moving'],badIndex=boatBatch.list.findIndex(o=>o.x===-30&&o.z===58);
     if(dockPass) M.update(186.43279879814415,c,R);
     const boatPose=new THREE.Matrix4();boatBatch.mesh.getMatrixAt(badIndex,boatPose);
     for(const [name,[a,d]] of Object.entries(shots)){
      c.position.fromArray(a).multiplyScalar(S);c.lookAt(new THREE.Vector3(...d).multiplyScalar(S));
      town.update(name==='oblique'?1.3:0,{x:(dockPass?-9:22)*S,z:(dockPass?51:45)*S},c);
      R.render(town.scene,c);frames[name]=R.domElement.toDataURL('image/webp',.92);
      counts[name]={...R.info.render};
     }
     const mapView=GlorylandMap.build(new THREE.Scene(),{time,quality:'low',environment:false});
     const aerial=await Promise.all(['solid','boats','sailboats','sailboats moving','tugs','ferries'].map(async key=>{
      const m=mapView.meshes[key],g=m.geometry;
      return [key,await hash(g.attributes.position.array),await hash(g.attributes.color.array),m.instanceMatrix&&await hash(m.instanceMatrix.array)];
     }));
     const aMap=mapView.stats(),walkMap=M.stats();
     mapView.dispose();town.destroy();R.dispose();R.forceContextLoss();
     return {night:time==='night',collision,near,far,art,aerial,aMap,walkMap,frames,counts,boatPose:boatPose.elements.slice(12,15)};
    },{time,shots,dockPass});
    assert.deepEqual(errors,[]);
    for(const [name,data] of Object.entries(result.frames)){
     const bytes=Buffer.from(data.split(',')[1],'base64');assert.ok(bytes.length>5000,name+' contains rendered detail: '+bytes.length);
     fs.writeFileSync(path.join(out,phase+'-'+time+'-'+name+'.webp'),bytes);
    }
    const {frames,...stats}=result;report[phase+'-'+time]=stats;
    fs.writeFileSync(path.join(out,dockPass?'dock-angle.json':'matched.json'),JSON.stringify(report,null,2)+'\n');
    console.log(phase,time,JSON.stringify({near:Object.values(stats.near).map(v=>v.length),art:stats.art,counts:stats.counts}));
   }finally{await p.close();}
  }
  fs.writeFileSync(path.join(out,dockPass?'dock-angle.json':'matched.json'),JSON.stringify(report,null,2)+'\n');
  const deltas={};
  for(const time of (dockPass?['night']:['day','night'])){
   const a=report['after-'+time],z=report['before-'+time];
   for(const data of ['collision','near','far','aerial','aMap'])assert.deepEqual(a[data],z[data],time+' '+data+' must remain unchanged');
   assert.deepEqual([a.near.boats.length,a.near.sailboats.length],[7,5]);
   assert.ok(a.art&&a.art.draw===1&&!a.art.fwSolid&&!a.art.invalid&&a.art.triangles<=11500&&a.art.bytes<1250000);
   deltas[time]=Object.keys(shots).map(k=>({
    angle:k,draws:a.counts[k].calls-z.counts[k].calls,triangles:a.counts[k].triangles-z.counts[k].triangles
   }));
   assert.ok(deltas[time].every(o=>o.draws<=1&&o.triangles<11500));
   if(dockPass){
    assert.ok(z.boatPose[0]>-10&&z.boatPose[0]<-8&&z.boatPose[2]<53,JSON.stringify(z.boatPose));
    assert.ok(a.boatPose[0]<-19||a.boatPose[2]>54,JSON.stringify(a.boatPose));
   }
  }
  console.log('PASS matched real Town WebGL, unchanged collision, 3D aerial, slips and offshore transforms',JSON.stringify(deltas));
 }finally{await b.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
