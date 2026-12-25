'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline', kind=process.argv[4]||'station';
const {CareerStore}=require(path.join(root,'career-progress.js'));
const mkStore=()=>{const data=new Map();return new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});};
const store=mkStore(), imported=mkStore();
const a=store.create('First Fox',false,'lion'),b=store.create('Second Rabbit',false,'rabbit');store.select(a.id);

const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 try{let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';const original=path.resolve(root,'.'+rel);if(!original.startsWith(root+path.sep)||!fs.statSync(original).isFile())return res.writeHead(404).end();const filename=rel==='/adventure/oldtown.js'&&process.env.OLDTOWN_PATH?process.env.OLDTOWN_PATH:original;const sz=fs.statSync(filename).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/),h={'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end)return res.writeHead(416).end();res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(filename,{start,end}).pipe(res);}else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(filename).pipe(res);}}catch{res.writeHead(404).end();}
});

(async()=>{
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
 let browser,page;
 try{
  browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});
  await page.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});localStorage.setItem(key,value);window.qaAwards=[]; const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(window.qaFailCareer&&k===key)throw new Error('QA simulated career quota');return original.call(this,k,v);};window.addEventListener('ringfighter-award',event=>qaAwards.push(structuredClone(event.detail)));},{key:store.key,value:store.export()});
  await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});console.log('NAVIGATED');
  const wait=(fn,args)=>page.waitForFunction(fn,args,{timeout:120000,polling:100});
  const tap=async s=>{console.log('TAP',s);await page.locator(s).tap({timeout:60000});console.log('TAPPED',s);};
  const selectStation=async mode=>{
   if(!await page.locator('#trainingDrawer[open]').count())await tap('.gm-tool-station');
   await tap('#trainingDrawer[open] [data-equipment="'+mode+'"]');
   await wait(mode=>app.engine.targetMode===mode&&!document.querySelector('#trainingDrawer[open]'),mode);
  };
  const start=async()=>{
   await tap('.gm-tool-timer');
   await wait(()=>!!app.engine.career.active);console.log('ACTIVE');
   // Auto walks the ordinary shadowboxing animation, producing real engine swing events.
   if(await page.evaluate(()=>app.engine.player.enabled))await tap('.gm-tool-auto');
   const metrics=await page.evaluate(()=>{
     const e=app.engine,c=e.career; const start=c.active?.seconds;
     if(!c.active)throw Error('Round ended prematurely');
     // Controlled real arena steps, no synthetic event/award/frame data; renderer
     // is disabled solely for CPU budget in this mobile-size browser.
     const old=e.renderer.render;
     e.renderer.render=()=>{};
     try{
      for(let n=0;n<300&&c.active&&(c.active.seconds<10.3||!c.active.attempts);n++){
       e.animTime+=.05*e.speed;
       const actualFrame=e.arena.update(e.animTime,e.technique,e.currentAnim);
       c.onFrame(actualFrame,.05);
       if(c.active?.seconds>13.8)break;
      }
      return {start,seconds:c.active?.seconds,attempts:c.active?.attempts,mode:e.targetMode,technique:e.technique,auto:!e.player.enabled};
     }finally{e.renderer.render=old;}
    });console.log('CONTROLLED REAL ARENA',JSON.stringify(metrics));assert(metrics.seconds>=10.1&&metrics.attempts>0);
   return await page.evaluate(()=>({id:app.engine.career.active.id,profileId:app.engine.career.active.profileId,seconds:app.engine.career.active.seconds,attempts:app.engine.career.active.attempts,xp:ringfighterGame.store.rank('lion').xp}));
  };
  const hold=()=>page.evaluate(()=>new Promise(resolve=>navigator.locks.request('ringfighter-career-v1:atomic',()=>new Promise(release=>{window.qaRelease=release;resolve();}))));
  const release=()=>page.evaluate(()=>qaRelease());
  const snapshot=eventId=>page.evaluate(id=>({event:qaAwards.find(r=>r.data.id===id),next:!!document.getElementById('advNext'),nextMode:document.getElementById('advNext')?._mode,visible:!!document.getElementById('advNext')?.offsetParent,mode:app.engine.targetMode,active:app.engine.career.active?.id??null,current:ringfighterGame.store.current()?.id,history:ringfighterGame.store.data.profiles.map(p=>({id:p.id,record:p.game.history.find(r=>r.id===id)})),toasts:AdventureOldTown.toastLog.slice()}),eventId);
  await tap('.first-menu[open] [data-entry=train]');
  await wait(()=>app.engine.trainingBoxerReady===true&&!document.querySelector('.first-menu[open]'));console.log('ARENA READY');
  await selectStation('none');
  const first=await start();console.log('REAL SHADOWBOXING',JSON.stringify(first));
  if(kind==='profile'){
   // Real completed session with one recoverable quota failure, then change
   // career using the visible Home Settings selector before retrying the old award.
   await page.evaluate(()=>window.qaFailCareer=true);
   await tap('.gm-tool-timer');
   await wait(id=>app.engine.career.pendingAwards.some(a=>a.id===id),first.id);
   assert(!await page.evaluate(id=>qaAwards.some(r=>r.data.id===id),first.id));
   await page.evaluate(()=>window.qaFailCareer=false);
   await tap('.gm-fab');
   await tap('.game-player-options[open] [data-option=home]');
   await wait(()=>!!document.querySelector('.first-menu[open]'));
   await tap('.first-menu[open] .first-menu-settings-row');
   await page.locator('.first-menu-saves select').selectOption(b.id);
   await tap('.first-menu-saves button');
   await wait(id=>ringfighterGame.store.current()?.id===id,b.id);
   await tap('.first-menu[open] .first-menu-square');
   await wait(()=>!!document.querySelector('.first-menu[open][data-menu-page=home]'));
   await tap('.first-menu[open] [data-entry=train]');
   await wait(()=>app.engine.trainingBoxerReady===true&&!document.querySelector('.first-menu[open]'));console.log('ARENA READY');
   await selectStation('none');
   await tap('.game-wallet');
   const history=page.locator('.game-dialog[open]').getByRole('button',{name:'History',exact:true});
   await history.tap({timeout:120000});
   await page.locator('.game-dialog[open][data-tab=history]').getByRole('button',{name:'Retry pending rewards',exact:true}).tap({timeout:120000});
   await wait(id=>qaAwards.some(r=>r.data.id===id),first.id);
   const state=await snapshot(first.id);console.log('RECOVERED OLD PROFILE',JSON.stringify(state));
   assert.equal(state.current,b.id);assert.ok(state.event.award.xp>0);
   assert.ok(state.history.find(r=>r.id===first.profileId).record);
   assert.equal(state.history.filter(r=>!!r.record).length,1);
   assert.equal(state.next,baseline);
   assert.equal(state.toasts.some(t=>t.includes('XP')),baseline);
   assert.deepEqual(errors,[]);
   if(process.env.SCREENSHOT)await page.screenshot({path:process.env.SCREENSHOT});
   console.log(baseline?'REPRODUCED recovered award announcing itself in wrong player career':'PASS recovered reward credits original career without feedback or Next in new player career');
   return;
  }
  await hold();
  if(kind==='station'){
   await selectStation('heavy');
  }else if(kind==='same'){
   await tap('.gm-tool-timer');
  }else throw Error('unknown scenario '+kind);
  await wait(()=>!app.engine.career.active);
  assert(!await page.evaluate(id=>qaAwards.some(r=>r.data.id===id),first.id),'award must still be queued');
  await release();
  await wait(id=>qaAwards.some(r=>r.data.id===id),first.id);
  await page.waitForTimeout(900);
  const state=await snapshot(first.id);console.log('REAL AWARD AFTER DELAY',JSON.stringify(state));
  assert.equal(state.current,first.profileId);assert.ok(state.event.award.xp>0);assert.ok(state.history.find(r=>r.id===first.profileId).record);assert.equal(state.history.filter(r=>!!r.record).length,1);
  assert.equal(state.mode,kind==='station'?'heavy':'none');
  assert.equal(state.next,kind==='same'||baseline);
  assert(state.toasts.some(t=>t.includes('XP')),'same owner receives XP feedback');
  assert.deepEqual(errors,[]);
  if(process.env.SCREENSHOT)await page.screenshot({path:process.env.SCREENSHOT});
  console.log(kind==='same'?'PASS positive same-station result and persisted XP':baseline?'REPRODUCED prior round Adventure Next on newly selected station':'PASS delayed award persisted but no stale next navigation');
 }finally{await page?.evaluate(()=>window.qaRelease?.()).catch(()=>{});await page?.close().catch(()=>{});await browser?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
