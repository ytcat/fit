'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
(async()=>{
 const s=await serve(), b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--renderer-process-limit=1']});
 try {
  const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'}), errors=[], missing=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='error'&&/WebGLProgram|shader/i.test(e.text()))errors.push(e.text());});
  let block=true;
  await p.route('**/assets/town-crew/crowd-b.webp*',r=>block?(missing.push(r.request().url()),r.fulfill({status:404,body:''})):r.continue());
  await p.goto('http://127.0.0.1:'+s.address().port,{waitUntil:'domcontentloaded',timeout:120000});
  await p.waitForFunction(()=>window.ArenaSets&&window.TownCrowd&&window.app?.engine?.renderer,null,{timeout:120000});
  await p.evaluate(()=>{
   window.townScan=o=>{const m=[],f=[];o.group.traverse(x=>{if(x.userData.townCrowd&&x.visible)m.push(x);if(x.userData.townCrowdFallback&&x.visible)f.push(x);});return {m,f};};
   window.a=ArenaSets.build('street','en');
  });
  await p.waitForFunction(()=>townScan(a).m.length&&townScan(a).f.length,null,{timeout:45000});
  const cold=await p.evaluate(()=>{const {m,f}=townScan(a); a.dispose(); return {cards:m.length,fallback:f.length};});
  assert.equal(missing.length,1);assert.ok(cold.cards>0&&cold.fallback>0);
  block=false;
  await p.evaluate(()=>{window.a=ArenaSets.build('street','en');window.b=ArenaSets.build('boxing_club','en');});
  await p.waitForFunction(()=>{const A=townScan(a),B=townScan(b);return A.m.length>0&&B.m.length>0&&!A.f.length&&!B.f.length;},null,{timeout:45000});
  const proof=await p.evaluate(()=>{
   const A=townScan(a), B=townScan(b), R=app.engine.renderer, list=q=>[...new Set(q.m.map(m=>m.material.uniforms.map.value))], aTex=list(A),bTex=list(B),counts=aTex.map(()=>0);
   aTex.forEach((t,i)=>t.addEventListener('dispose',()=>counts[i]++));
   const scene=new THREE.Scene(),c=new THREE.PerspectiveCamera(46,393/852,.15,130);
   c.position.set(6,3.8,5);c.lookAt(0,1,0);a.tick(.9,1,11);
   scene.add(a.group);R.render(scene,c);
   const image=R.domElement.toDataURL('image/png');
   a.dispose();const oneKeeps=counts.every(n=>n===0);b.dispose();
   return {image,cards:A.m.length,shared:aTex.every(t=>bTex.includes(t)),oneKeeps,release:aTex.every((t,i)=>t.image===null&&counts[i]===1),mips:aTex.some(x=>x.generateMipmaps)};
  });
  assert.ok(proof.shared&&proof.oneKeeps&&proof.release&&!proof.mips);assert.deepEqual(errors,[]);
  if(process.argv[2])fs.writeFileSync(process.argv[2],Buffer.from(proof.image.split(',')[1],'base64'));
  delete proof.image;console.log('PASS mobile Chromium arena atlas 404 fallback, good retry, shared release, real render:',{cold,proof});
 }finally{await b.close();s.closeAllConnections();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
