'use strict';
const {chromium}=require('playwright'),{execFileSync}=require('node:child_process'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {serve,boot}=require('./serve.cjs');
const dir=process.argv[2],light=process.argv[3]||'day',base='bb34c94e0ad2bf683bb70571ebe603e504f04ce5';
const old=execFileSync('git',['show',base+':adventure/gloryland-map.js'],{encoding:'utf8',maxBuffer:4*1024*1024});
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
(async()=>{
 assert.ok(dir);fs.mkdirSync(dir,{recursive:true});
 const s=await serve(),b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 const out={};
 try {
  for(const phase of ['before','after']){
   const p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block'}), errors=[];
   p.on('pageerror',e=>errors.push(e.message));let served=0;
   if(phase==='before')await p.route('**/adventure/gloryland-map.js*',r=>{served++;return r.fulfill({body:old,contentType:'application/javascript'});});
   await boot(p,'http://127.0.0.1:'+s.address().port,'en','City Graphics QA');
   if(!await p.evaluate(()=>Boolean(window.GlorylandMap)))await p.addScriptTag({url:"/adventure/gloryland-map.js"});
   const overhead=await p.evaluate(async light=>{
    const map=GlorylandMap.build(new THREE.Scene(),{quality:'low',time:light,environment:false});
    try {
     const c=map.meshes.ground.material.map.image;
     const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
     const bytes=await crypto.subtle.digest('SHA-256',pixels);
     return {size:[c.width,c.height],hash:Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('')};
    } finally{map.dispose();}
   },light);
   await p.evaluate(look=>FreeWalk.open({start:'oldtown',look}),light);
   await p.waitForFunction(()=>!!FreeWalk.qa.town&&!FreeWalk.snapshot().busy,null,{timeout:120000});
   const result=await p.evaluate(()=>{
    const t=FreeWalk.qa.town,g=t.grid,T=THREE;
    const hash=arr=>{let h=2166136261;for(const v of arr)h=Math.imul((h^v)>>>0,16777619);return h>>>0;};
    const locate=b=>{
     for(const bx of [-.4,.4,-.25,.25])for(const bz of [-.37,.37,-.2,.2]){
      const dx=bx*b.w,dz=bz*b.d,x=(b.x+dx*Math.cos(b.ang)+dz*Math.sin(b.ang))*t.S,z=(b.z-dx*Math.sin(b.ang)+dz*Math.cos(b.ang))*t.S;
      if(g.allowed(x,z))return [x,z];
     }
    };
    const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(393,852);r.outputEncoding=T.sRGBEncoding;
    const cam=new T.PerspectiveCamera(48,393/852,.07,320), shots={}, coords={};
    function sample(name,pred){
     const point=t.map.layout.blocks.filter(pred).map(locate).find(Boolean);if(!point)return;
     const [x,z]=point,y=g.top(x,z);
     cam.position.set(x-1.4,y+4.2,z-4.8);cam.lookAt(x+.4,y+.02,z+.8);
     r.render(t.scene,cam); shots[name]=r.domElement.toDataURL().split(',')[1];coords[name]=point;
    }
    sample('oldtown',b=>b.district==='oldtown'&&b.kind==='square');
    sample('park',b=>b.kind==='park');
    sample('suburb',b=>b.district==='suburb');
    const stats=t.snapshot(); const info={nav:[g.walk.length,hash(g.walk),hash(new Uint32Array(g.heights.buffer))],atlas:t.map.meshes.ground.material.map.image.width,tris:stats.map.triangles??null,coords};
    r.dispose();r.forceContextLoss();
    return {info,shots};
   });
   assert.deepEqual(errors,[]); if(phase==='before')assert.ok(served);
   for(const [k,v] of Object.entries(result.shots))fs.writeFileSync(path.join(dir,phase+'-'+k+'.png'),Buffer.from(v,'base64'));
   out[phase]={...result.info,overhead,images:Object.fromEntries(Object.entries(result.shots).map(([k,v])=>[k,sha(Buffer.from(v,'base64'))]))};
   console.log(phase,JSON.stringify(out[phase]));
   await p.close();
  }
  assert.deepEqual(out.before.nav,out.after.nav);
  assert.deepEqual(out.before.overhead,out.after.overhead,'the original non-walk overhead map ground atlas is pixel-identical');
  assert.ok(out.after.tris-out.before.tris<=8000,'square slabs, roof joins and Fair cars stay within the shared mobile triangle budget');
  assert.deepEqual(out.before.coords,out.after.coords);
  assert.equal(out.after.atlas,2048);
  assert.ok(Object.keys(out.after.images).length>=2);
  for(const k of Object.keys(out.after.images))assert.notEqual(out.before.images[k],out.after.images[k],k+' did not render differently');
  fs.writeFileSync(path.join(dir,'comparison.json'),JSON.stringify(out,null,2));
  console.log('PASS unchanged navigation and terrain raster; changed street textures rendered at phone size');
 }finally{await b.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
