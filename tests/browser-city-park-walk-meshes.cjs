'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
const baseline=process.argv[2]==='baseline';
const root=process.env.GOTRFIX||path.resolve(__dirname,'..'),{serve}=require(root+'/qa/free-walk-city/serve.cjs'),{CareerStore}=require(root+'/career-progress.js'),C=require(root+'/adventure/free-walk/free-walk-core.js');
(async()=>{
 const local=new Map(),storage={getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,String(v)),removeItem:k=>local.delete(k)};
 const seed=new CareerStore(storage);seed.create('Disposable Parked City',false,'lion');const id=seed.current().id;
 assert.equal(seed.gameAction({type:'adventure',adventure:'story',step:'dream_arrival'}).ok,true);
 local.set(C.walkKey(id),JSON.stringify({step:'dream_gym_talk',phase:'arrived',open:false,t:Date.now()}));
 local.set('gotr.adv.intro.'+id,'1');local.set(C.saveKey(id),C.serialize({x:107.67,z:-114.88,ry:Math.PI/2}));
 const server=await serve();let browser;
 try{
 browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE||process.env.CHROME,args:['--no-sandbox','--enable-unsafe-swiftshader','--mute-audio']});
 const ctx=await browser.newContext({viewport:{width:1100,height:820},isMobile:false,hasTouch:false,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
 await ctx.addInitScript(items=>{for(const [k,v] of items)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);},[...local]);
 const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded',timeout:45000});
 await p.waitForFunction(()=>!!window.FreeWalk&&window.app?.engine?.renderer,null,{timeout:120000});
 // Resource ownership proof uses real scene construction and menu/Continue
 // input. Only GPU draws/initial warm-up are suppressed on software Chromium.
 await p.evaluate(()=>{
  app.engine.renderer.render=()=>{};
  const build=FreeWalkTown.build;
  FreeWalkTown.build=(...a)=>{const t=build(...a);t.ready=async()=>true;return t;};
 });
 const enter=async()=>{
  await p.locator('.first-menu [data-entry=adventure]').click({timeout:70000});
  await p.locator('.first-menu [data-adventure-action=continue]').click({timeout:70000});
  await p.waitForFunction(()=>window.FreeWalk?.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:120000});
 };
 await enter();
 const first=await p.evaluate(()=>{
  const t=FreeWalk.qa.town;
  const isBlob=m=>m.type==='Mesh'&&m.geometry?.type==='PlaneGeometry'&&m.geometry.parameters.width===1.1&&m.geometry.parameters.height===1.1&&m.material?.type==='MeshBasicMaterial'&&m.material.map?.isCanvasTexture&&m.material.transparent&&!m.material.depthWrite&&!m.material.toneMapped&&m.renderOrder===1;
  const rings=()=>t.scene.children.filter(m=>m.name==='Free Walk destination ring');
  const blobs=()=>t.scene.children.filter(isBlob);
  const ring=rings()[0],blob=blobs()[0],counts={};
  if(!ring||!blob)throw Error('run-owned ring and shadow not found');
  for(const [key,obj] of Object.entries({ringGeo:ring.geometry,ringMat:ring.material,blobGeo:blob.geometry,blobMap:blob.material.map,blobMat:blob.material}))obj.addEventListener('dispose',()=>{counts[key]=(counts[key]||0)+1});
  window.qaParkCity={t,ring,blob,counts,rings,blobs,id:ringfighterGame.store.current().id,coins:ringfighterGame.store.wallet().coins,position:FreeWalk.snapshot().s};
  return {tier:t.tier,rings:rings().length,blobs:blobs().length,position:qaParkCity.position,id:qaParkCity.id,coins:qaParkCity.coins};
 });
 console.log('First actual City',JSON.stringify(first));assert.equal(first.tier,'high');assert.equal(first.rings,1);assert.equal(first.blobs,1);assert.equal(first.id,id);
 await p.locator('.fw-options').click({timeout:30000});await p.locator('dialog.game-player-options [data-option=home]').click({timeout:30000});
 await p.waitForFunction(()=>!FreeWalk.playing&&!!FreeWalkTown.parked&&!!document.querySelector('.first-menu [data-entry=adventure]'),null,{timeout:90000});
 const closed=await p.evaluate(()=>({parked:FreeWalkTown.parked,counts:qaParkCity.counts,ringAttached:qaParkCity.ring.parent===qaParkCity.t.scene,blobAttached:qaParkCity.blob.parent===qaParkCity.t.scene,rings:qaParkCity.rings().length,blobs:qaParkCity.blobs().length}));
 console.log('Actual Home parked',JSON.stringify(closed));assert.match(closed.parked,/high$/);
 await enter();
 const reopened=await p.evaluate(()=>{
  const q=qaParkCity,t=FreeWalk.qa.town;
  return {reused:t===q.t,id:ringfighterGame.store.current().id,coins:ringfighterGame.store.wallet().coins,position:FreeWalk.snapshot().s,rings:q.rings().length,blobs:q.blobs().length,oldRingRetained:q.rings().includes(q.ring),oldBlobRetained:q.blobs().includes(q.blob),counts:q.counts};
 });
 console.log('Actual Continue reopened',JSON.stringify(reopened));
 assert.equal(reopened.reused,true);assert.equal(reopened.id,first.id);assert.equal(reopened.coins,first.coins);assert.equal(reopened.position.x,first.position.x);assert.equal(reopened.position.z,first.position.z);
 if(baseline){
  assert.deepEqual(closed.counts,{ringGeo:2,ringMat:1,blobGeo:2,blobMap:2,blobMat:1});
  assert.equal(closed.ringAttached,true);assert.equal(closed.blobAttached,true);assert.equal(closed.rings,1);assert.equal(closed.blobs,1);
  assert.equal(reopened.oldRingRetained,true);assert.equal(reopened.oldBlobRetained,true);assert.equal(reopened.rings,2);assert.equal(reopened.blobs,2);assert.deepEqual(errors,[]);
  console.log('REPRODUCED actual parked City retained two old meshes and repeated real geometry/map disposal');return;
 }
 assert.deepEqual(closed.counts,{ringGeo:1,ringMat:1,blobGeo:1,blobMap:1,blobMat:1});
 assert.equal(closed.ringAttached,false);assert.equal(closed.blobAttached,false);assert.equal(closed.rings,0);assert.equal(closed.blobs,0);
 assert.equal(reopened.oldRingRetained,false);assert.equal(reopened.oldBlobRetained,false);assert.equal(reopened.rings,1);assert.equal(reopened.blobs,1);assert.deepEqual(errors,[]);
 console.log('PASS actual desktop City Home and Continue reuse one destination ring and contact shadow with exactly-once run-owned disposal');
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
