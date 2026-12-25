'use strict';
const assert=require('node:assert/strict'), path=require('node:path');
const {chromium}=require('playwright');
const [root,mode='baseline',control='retry']=process.argv.slice(2);
const {CareerStore}=require(path.resolve(root,'career-progress.js'));
const {serve}=require(path.resolve(root,'qa/free-walk-city/serve.cjs'));
(async()=>{
 const server=await serve();
 const browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio']});
 try{
 const page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block'});
 const data=new Map(),seed=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
 await seed.withWrite(()=>seed.create('Disposable arrival QA'));
 await page.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});localStorage.setItem('shadowbox-language','en');if(!localStorage.getItem(key))localStorage.setItem(key,value);},{key:seed.key,value:data.get(seed.key)});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:90000});
 await page.waitForFunction(()=>window.FreeWalk&&window.FreeWalkTown&&window.StoryScenes&&window.app?.engine?.renderer&&document.querySelector('.first-menu[open]'),null,{timeout:120000});
 await page.evaluate(control=>{
   const trace=window.arrivalFault={enabled:control!=='healthy',opens:[],builds:[],films:[],maps:0,taps:[]};
   const open=FreeWalk.open;FreeWalk.open=function(opts){trace.opens.push({...opts});return open.call(this,opts)};
   const build=FreeWalkTown.build;FreeWalkTown.build=function(opts){const town=build.call(this,opts);trace.builds.push({quality:opts.quality,fail:trace.enabled});if(trace.enabled)town.ready=async()=>{throw Error('QA: allocated town cannot finish warming')};return town;};
   const play=StoryScenes.play;StoryScenes.play=function(id,...args){trace.films.push(id);return play.call(this,id,...args)};
   new MutationObserver(es=>{for(const e of es)for(const n of e.addedNodes)if(n.matches?.('dialog.game-home'))trace.maps++;}).observe(document.body,{childList:true});
   document.addEventListener('click',e=>{if(e.isTrusted)trace.taps.push({text:e.target.closest('button')?.textContent.trim(),trusted:e.isTrusted});},true);
 },control);
 await page.locator('.first-menu [data-entry=adventure]').tap({timeout:60000});
 await page.locator('.first-menu [data-adventure-action=new]').tap({timeout:60000});
 await page.waitForFunction(()=>DreamScenes.playing==='dream_opening'&&['play','map'].includes(DreamScenes.debug?.phase)&&!!document.querySelector('dialog.dream-scene[open] .dream-skip'),null,{timeout:180000}).catch(async e=>{console.error('ARRIVAL OPENING DIAGNOSTIC',JSON.stringify(await page.evaluate(()=>({phase:DreamScenes.debug?.phase,playing:DreamScenes.playing,scene:StoryScenes.playing,trace:arrivalFault,version:APP_VERSION.number,dialogs:[...document.querySelectorAll('dialog[open]')].map(d=>({cls:d.className,text:d.textContent.slice(0,250)})),profile:ringfighterGame.store.current()?.id,step:FreeWalk.storyNow()?.step}))));throw e;});
 console.log('ACTUAL OPENING READY',JSON.stringify(await page.evaluate(()=>({phase:DreamScenes.debug?.phase,films:arrivalFault.films,taps:arrivalFault.taps}))));
 const player=await page.evaluate(()=>({id:ringfighterGame.store.current().id,coins:ringfighterGame.store.wallet().coins}));
 await page.locator('dialog.dream-scene .dream-skip').tap({timeout:20000});
 const snap=()=>page.evaluate(()=>{const id=ringfighterGame.store.current().id;return {id,coins:ringfighterGame.store.wallet().coins,done:AdventureProgress.dreamDone(ringfighterGame.store.game(),'dream_arrival'),gym:AdventureProgress.dreamDone(ringfighterGame.store.game(),'dream_gym_talk'),step:FreeWalk.storyNow()?.step,walk:FreeWalk.storyWalk()?.record??null,city:FreeWalk.snapshot(),scene:StoryScenes.playing,book:JSON.parse(localStorage.getItem('gotr.mystery.v2.'+id)||'null'),trace:arrivalFault,retry:!!document.querySelector('dialog.sf-fair-walk-retry[open]')}});
 if(control!=='healthy'){
   await page.waitForFunction(()=>arrivalFault.opens.length>=2&&(StoryScenes.playing==='dream_gym_talk'||document.querySelector('dialog.sf-fair-walk-retry[open]')),null,{timeout:150000});
   const bad=await snap();console.log('ARRIVAL_FAULT',JSON.stringify(bad));assert.equal(bad.done,true);assert.equal(bad.gym,false);assert.equal(bad.id,player.id);assert.equal(bad.coins,player.coins);assert.equal(bad.step,'dream_gym_talk');assert.equal(bad.city,null);assert.equal(bad.walk,null);assert.ok(bad.trace.builds.filter(v=>v.fail).length>=2);assert.equal(bad.trace.maps,0);assert.equal(bad.book,null);
   if(mode==='baseline'){assert.equal(bad.scene,'dream_gym_talk');assert.equal(bad.retry,false);assert.deepEqual(errors,[]);return;}
   assert.equal(bad.retry,true);assert.notEqual(bad.scene,'dream_gym_talk');assert.deepEqual(bad.trace.films,['dream_opening']);
   await page.evaluate(()=>{arrivalFault.enabled=false});
   const box=page.locator('dialog.sf-fair-walk-retry[open]');
   if(control==='menu'){
     await box.getByRole('button',{name:'Main menu',exact:true}).tap();await page.locator('.first-menu [data-entry=adventure]').tap({timeout:60000});
     await page.locator('.first-menu [data-adventure-action=continue]').tap({timeout:60000});
   }else await box.getByRole('button',{name:'Retry',exact:true}).tap();
 }
 await page.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy&&!DreamScenes.playing,null,{timeout:180000});
 const book=page.locator('[data-cm-panel][data-cm-father]:not([hidden])');
 await book.waitFor({timeout:30000});
 await page.waitForFunction(()=>document.querySelector('.cm-father-art')?.naturalWidth===1155&&!document.querySelector('[data-cm-panel]').hasAttribute('data-cm-opening'),null,{timeout:30000});
 const ok=await snap();console.log('ARRIVAL_RETRY_OK',JSON.stringify(ok));assert.equal(ok.id,player.id);assert.equal(ok.coins,player.coins);assert.equal(ok.done,true);assert.equal(ok.gym,false);assert.equal(ok.step,'dream_gym_talk');assert.equal(ok.city.destination,'bruno');assert.equal(ok.city.walk,'dream_gym_talk');assert.equal(ok.city.carry,'duffel');assert.equal(ok.city.ticket,'dream_gym_talk');assert.deepEqual(ok.book.found,['father_letter']);assert.equal(ok.trace.maps,0);assert.equal(ok.retry,false);assert.deepEqual(ok.trace.films,['dream_opening']);
 assert.ok(await page.evaluate(()=>{const s=FreeWalk.snapshot().s,a=FreeWalk.qa.town.targets.bus_stop;return Math.hypot(s.x-a.x,s.z-a.z)<1}));
 await book.locator('[data-cm-continue-walk=bruno]').tap();await book.waitFor({state:'hidden'});
 assert.equal((await snap()).city.destination,'bruno');assert.deepEqual(errors,[]);
 if(process.env.GOTR_ARRIVAL_CAPTURE)await page.screenshot({path:process.env.GOTR_ARRIVAL_CAPTURE,timeout:20000});
 } finally {await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});

