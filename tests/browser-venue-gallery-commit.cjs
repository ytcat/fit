'use strict';
// Actual arena gallery controls and asynchronous career commit, with trusted phone touch.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]),mode=process.argv[3];assert(['baseline','candidate'].includes(mode));
const {CareerStore}=require(path.join(root,'career-progress.js'));
const storage=new Map(),seed=new CareerStore({getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)});
seed.create('Temporary venue selection QA',false,'lion');
const mime={'.js':'application/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 try{
  let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';
  const file=path.resolve(root,'.'+rel);if(!file.startsWith(root+path.sep)||!fs.statSync(file).isFile())return res.writeHead(404).end();
  const sz=fs.statSync(file).size,range=typeof req.headers.range==='string'&&req.headers.range.match(/^bytes=(\d+)-(\d*)$/),h={'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
  if(range){const start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end)return res.writeHead(416).end();res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(file,{start,end}).pipe(res);}
  else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(file).pipe(res);}
 }catch{res.writeHead(404).end();}
});

(async()=>{
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
 let browser;
 try{
  browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  const context=await browser.newContext({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'}),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',e.message)});
  await page.addInitScript(({key,record})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});localStorage.setItem(key,record);},{key:seed.key,record:seed.export()});
  const wait=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:120000}),tap=sel=>page.locator(sel).tap({timeout:60000});
  const settle=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});
  await tap('.first-menu[open] [data-entry=train]');await wait(()=>app.engine.trainingBoxerReady===true&&!document.querySelector('.first-menu[open]'));
  await page.evaluate(()=>{app.engine.renderer.render=()=>{};});
  if(await page.locator('#trainingDrawer[open]').count()){await tap('#trainingDrawer[open] [data-equipment="none"]');await wait(()=>app.engine.targetMode==='none'&&!document.querySelector('#trainingDrawer[open]'));}
  await page.evaluate(()=>{
   if(!navigator.locks||!ringfighterGame.store.atomic)throw Error('real browser Web Locks unavailable');
   window.venueTouches=[];
   document.addEventListener('pointerdown',ev=>{const card=ev.target.closest('.venue-choice');if(card)venueTouches.push({trusted:ev.isTrusted,pointer:ev.pointerType,id:card.dataset.venueId});},true);
  });
  const snapshot=()=>page.evaluate(()=>{
    const d=document.querySelector('.game-venue-gallery[open]'),id=ringfighterGame.store.game().venue;
    const actual=[...d.querySelectorAll('.venue-choice[aria-pressed=true]')].map(n=>n.dataset.venueId);
    return {id,actual,detail:d.querySelector('.venue-description').textContent,profile:ringfighterGame.store.current().id,wallet:ringfighterGame.store.wallet(),lastTouch:venueTouches.at(-1),touches:venueTouches.length,
     descriptions:Object.fromEntries(GameVenues.catalog.map(v=>[v.id,v.description[app.lang]]))};
  });
  const names={en:'Arena styles',he:'סגנונות זירה',ru:'Стиль арены'};
  const openGallery=async lang=>{
   await tap('#gameModes .gm-fab');await tap('#gameModesList .gm-item[data-mode=world]');
   await page.locator('dialog.game-dialog[data-tab=world][open] .game-world-hero').waitFor();
   await page.locator('dialog.game-dialog[data-tab=world][open] .game-world-hero').getByRole('button',{name:names[lang],exact:true}).tap();
   await page.locator('.game-venue-gallery[open] .venue-choice').first().waitFor();
  };
  let proved=0;
  for(const lang of ['en','he','ru']){
   await page.evaluate(l=>app.setLanguage(l),lang);await openGallery(lang);
   const before=await snapshot(),target=before.id==='default'?'neon_strip':'default';
   assert.deepEqual(before.actual,[before.id]);
   // Hold the true origin-wide career lock, not a substituted save method.
   await page.evaluate(()=>new Promise(resolve=>{
    window.releaseVenueWrite=null;
    navigator.locks.request('ringfighter-career-v1:atomic',()=>new Promise(done=>{window.releaseVenueWrite=done;resolve();}));
   }));
   await tap('.game-venue-gallery[open] .venue-choice[data-venue-id="'+target+'"]');
   const pending=await snapshot();assert.equal(pending.id,before.id);assert.deepEqual(pending.actual,[before.id]);assert.equal(pending.touches,before.touches+1);
   assert.deepEqual(pending.lastTouch,{trusted:true,pointer:'touch',id:target});
   await page.evaluate(()=>{releaseVenueWrite();window.releaseVenueWrite=null;});
   await wait(id=>ringfighterGame.store.game().venue===id,target);await settle();
   const after=await snapshot(),expected=mode==='baseline'?before.id:target;
   assert.deepEqual(after.actual,[expected]);assert.equal(after.detail,after.descriptions[expected]);assert.equal(after.profile,before.profile);assert.deepEqual(after.wallet,before.wallet);
   console.log('VENUE_NATIVE',mode,JSON.stringify({lang,previous:before.id,saved:after.id,badge:after.actual,description:after.detail,lastTouch:after.lastTouch}));
   await tap('.game-venue-gallery[open] .game-close');await wait(()=>!document.querySelector('.game-venue-gallery[open]'));
   await openGallery(lang);const reopened=await snapshot();assert.equal(reopened.id,target);assert.deepEqual(reopened.actual,[target]);assert.equal(reopened.detail,reopened.descriptions[target]);
   await tap('.game-venue-gallery[open] .game-close');await wait(()=>!document.querySelector('.game-venue-gallery[open]'));
   proved++;
  }
  assert.equal(proved,3);assert.deepEqual(errors,[]);console.log(mode==='baseline'?'REPRODUCED native committed arena with stale gallery in three languages':'PASS native venue selection and description update after true career commit; all three languages, preserved wallet/profile, reopen correct');
 }finally{await browser?.close().catch(()=>{});server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
