'use strict';
// Genuine native touch on two actual game pages, queued through Web Locks.
// A held lock only arranges deterministic scheduling; both choices use the UI.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]),mode=process.argv[3];assert(['baseline','candidate'].includes(mode));
const {CareerStore}=require(path.join(root,'career-progress.js'));
const data=new Map(),seed=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
const owner=seed.create('Queue QA',false,'lion'),other=seed.create('Other QA',false,'rabbit');assert(seed.select(owner.id));
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 try{let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';const filename=path.resolve(root,'.'+rel);if(!filename.startsWith(root+path.sep)||!fs.statSync(filename).isFile())return res.writeHead(404).end();const sz=fs.statSync(filename).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/),h={'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end)return res.writeHead(416).end();res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(filename,{start,end}).pipe(res);}else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(filename).pipe(res);}}catch{res.writeHead(404).end();}
});
(async()=>{
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));let browser;
 try{
  browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  const context=await browser.newContext({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'}),errors=[];
  const address='http://127.0.0.1:'+server.address().port+'/?gfx=low';
  await context.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});if(!localStorage.getItem(key))localStorage.setItem(key,value);},{key:seed.key,value:seed.export()});
  const open=async page=>{
   page.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});
   await page.bringToFront();await page.goto(address,{timeout:120000});
   await page.locator('.first-menu[open] [data-entry=train]').tap({timeout:60000});
   await page.waitForFunction(()=>app.engine.trainingBoxerReady===true&&!document.querySelector('.first-menu[open]'),null,{timeout:120000});
   await page.evaluate(()=>{app.engine.renderer.render=()=>{};});
   if(await page.locator('#trainingDrawer[open]').count()){await page.locator('#trainingDrawer[open] [data-equipment="none"]').tap();await page.waitForFunction(()=>app.engine.targetMode==='none'&&!document.querySelector('#trainingDrawer[open]'));}
   await page.locator('#playerProfile').tap({timeout:60000});
   await page.locator('dialog.career-returning[open] [data-fighter=lion]').waitFor({timeout:60000});
   assert.equal(await page.locator('dialog.career-returning[open] [data-fighter=lion]').getAttribute('aria-checked'),'true');
   await page.evaluate(()=>{window.fighterTouches=[];document.addEventListener('pointerdown',e=>{const b=e.target.closest('.career-fighter');if(b)fighterTouches.push({species:b.dataset.fighter,trusted:e.isTrusted,pointer:e.pointerType});},true);});
  };
  const local=await context.newPage(),remote=await context.newPage();await open(local);await open(remote);
  const lock='ringfighter-career-v1:atomic';
  // The real Home/training bootstrap generates the daily digest and sets
  // lastTickUTCday. Its normal write must settle BEFORE the selection race.
  const readCareer=key=>local.evaluate(k=>JSON.parse(localStorage.getItem(k)).data,key);
  await local.waitForFunction(({id,key})=>Number.isInteger(JSON.parse(localStorage.getItem(key)).data.profiles.find(p=>p.id===id)?.game.world.lastTickUTCday),{id:owner.id,key:seed.key},{timeout:60000});
  await remote.evaluate(key=>{window.heldCareer=false;void navigator.locks.request(key,()=>new Promise(resolve=>{window.releaseCareer=resolve;window.heldCareer=true;}));},lock);
  await remote.waitForFunction(()=>heldCareer===true);
  const before=await readCareer(seed.key),beforeOwner=before.profiles.find(p=>p.id===owner.id);
  assert.equal(before.active,owner.id);assert.equal(beforeOwner.species,'lion');
  assert.deepEqual(beforeOwner.boxers,seed.current().boxers);
  assert.deepEqual(beforeOwner.game.ledger,seed.game().ledger);
  assert.deepEqual(beforeOwner.game.world.progress,seed.game().world.progress);
  assert.deepEqual(before.profiles.find(p=>p.id===other.id),seed.data.profiles.find(p=>p.id===other.id));
  await remote.locator('dialog.career-returning[open] [data-fighter=rabbit]').tap({timeout:60000});
  await remote.waitForFunction(()=>app.engine.coach.species==='rabbit',null,{timeout:120000});
  await remote.waitForFunction(async key=>(await navigator.locks.query()).pending.filter(x=>x.name===key).length>=2,lock,{timeout:60000});
  assert.deepEqual(await remote.evaluate(()=>fighterTouches),[{species:'rabbit',trusted:true,pointer:'touch'}]);
  await local.bringToFront();
  assert.equal(await local.evaluate(()=>ringfighterGame.store.current().species),'lion','local choice must capture pre-queue lion');
  // Choosing the already visible fighter is still a real explicit selection.
  await local.locator('dialog.career-returning[open] [data-fighter=lion]').tap({timeout:60000});
  await local.waitForFunction(async key=>(await navigator.locks.query()).pending.filter(x=>x.name===key).length>=3,lock,{timeout:60000});
  assert.deepEqual(await local.evaluate(()=>fighterTouches),[{species:'lion',trusted:true,pointer:'touch'}]);
  await remote.evaluate(()=>releaseCareer());
  await local.evaluate(key=>navigator.locks.request(key,()=>{}),lock);
  const expected=mode==='baseline'?'rabbit':'lion';
  const after=await readCareer(seed.key),result={coach:await local.evaluate(()=>app.engine.coach.species),species:after.profiles.find(p=>p.id===owner.id).species,active:after.active};
  console.log('NATIVE QUEUED FIGHTER',JSON.stringify({mode,visible:result.coach,persisted:result.species,active:result.active}));
  assert.equal(result.coach,'lion');assert.equal(result.species,expected);assert.equal(result.active,owner.id);
  // Assert the ENTIRE persisted document is invariant through the queue except the winner's species.
  const expectedDoc=structuredClone(before);expectedDoc.profiles.find(p=>p.id===owner.id).species=expected;
  assert.deepEqual(after,expectedDoc);
  // Reopen an actual game page to verify the saved selection, rather than the
  // in-memory rig that may still look correct even when persistence failed.
  await local.reload({timeout:120000});await local.locator('.first-menu[open]').waitFor({timeout:120000});
  await local.waitForFunction(()=>ringfighterGame.store.current()?.species!=null);
  assert.equal(await local.evaluate(()=>ringfighterGame.store.current().species),expected);
  assert.deepEqual(errors,[]);
  console.log(mode==='baseline'?'REPRODUCED native last requested fighter is lost despite successful UI selection':'PASS native last requested fighter persisted across reload with same career and wallet');
  await context.close();
 }finally{await browser?.close().catch(()=>{});server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
