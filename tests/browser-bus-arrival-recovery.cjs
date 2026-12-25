'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');const root=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline',incomplete=process.argv.includes('--before-save'),unsaved=process.argv.includes('--unsaved');
const {serve}=require(path.join(root,'qa/free-walk-city/serve.cjs')),{CareerStore}=require(path.join(root,'career-progress.js'));
(async()=>{const server=await serve();let browser;try{
 browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio']});
 const page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block',reducedMotion:'reduce'});
 const data=new Map(),seed=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});await seed.withWrite(()=>seed.create('Disposable bus recovery QA'));
 await page.addInitScript(({key,value})=>{
  if(!localStorage.getItem(key))localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');
  Object.defineProperty(Navigator.prototype,'platform',{configurable:true,get:()=> 'iPhone'});Object.defineProperty(Navigator.prototype,'userAgent',{configurable:true,get:()=> 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit Version/26.0 Mobile Safari'});Object.defineProperty(Navigator.prototype,'deviceMemory',{configurable:true,get:()=>undefined});
  // Only navigation classification is fault-injected: keep actual browser reload, current sessionStorage and real game boot.
  if(sessionStorage.getItem('qa.bus.navigate')){const get=Performance.prototype.getEntriesByType;Performance.prototype.getEntriesByType=function(type){return type==='navigation'?[{type:'navigate'}]:get.call(this,type);};Object.defineProperty(Document.prototype,'wasDiscarded',{configurable:true,get:()=>false});}
  // Software-host diagnostic: suppress only rendering/compile, not scene construction, input, timers or story saves.
  const t=setInterval(()=>{const renderer=window.app?.engine?.renderer;if(renderer){renderer.render=()=>{};renderer.compile=()=>{};clearInterval(t);}},10);
 },{key:seed.key,value:data.get(seed.key)});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:90000});
 const wait=(f,a=null,ms=120000)=>page.waitForFunction(f,a,{timeout:ms,polling:100});
 await wait(()=>window.FreeWalk&&window.StoryScenes&&window.ringfighterGame?.store?.current()&&document.querySelector('.first-menu[open]'));
 await page.evaluate(({incomplete,unsaved})=>{
  if(incomplete){let armed=false;
   // Natural opening finish calls the actual rig/scene teardown before the story save. Observe whether checkpoint precedes it.
   const raw=StorySets.build;StorySets.build=(...args)=>{const set=raw(...args);if(args[2]?.openingBus){const old=set.dispose;set.dispose=function(...a){if(!armed){armed=true;window.qaEarlyToken=sessionStorage.getItem('gotr.adventure.handoff');window.qaEarlyDone=AdventureProgress.dreamDone(ringfighterGame.store.game(),'dream_arrival');}return old.apply(this,a);};}return set;};
  }
  if(unsaved){const st=ringfighterGame.store,action=st.actionAsync;st.actionAsync=function(a){if(a.type==='adventure'&&a.adventure==='story'&&a.step==='dream_arrival'){window.qaHeldSave=true;return new Promise(()=>{});}return action.call(this,a);};}
  else {const open=FreeWalk.open;FreeWalk.open=o=>{if(o?.arrivalStart){window.qaHeldArrival=true;return new Promise(()=>{});}return open(o);};}
 },{incomplete,unsaved});
 await page.locator('.first-menu [data-entry=adventure]').tap({timeout:60000});await page.locator('.first-menu [data-adventure-action=new]').tap({timeout:60000});
 await wait(()=>DreamScenes.playing==='dream_opening'&&DreamScenes.debug?.phase==='play');
 // Advance to visible exit, then let actual film finish, not a direct story write or Skip.
 await page.evaluate(()=>DreamScenes.seek(14.85));
 await wait(hold=>(hold?window.qaHeldSave:window.qaHeldArrival)&&JSON.parse(sessionStorage.getItem('gotr.adventure.handoff')||'null')?.kind==='arrival',unsaved);
 const before=await page.evaluate(()=>({id:ringfighterGame.store.current().id,coins:ringfighterGame.store.wallet().coins,done:AdventureProgress.dreamDone(ringfighterGame.store.game(),'dream_arrival'),gym:AdventureProgress.dreamDone(ringfighterGame.store.game(),'dream_gym_talk'),token:JSON.parse(sessionStorage.getItem('gotr.adventure.handoff')),early:window.qaEarlyToken??null,earlyDone:window.qaEarlyDone??null}));
 assert.equal(before.done,!unsaved);assert.equal(before.gym,false);assert.equal(before.token.id,before.id);console.log('REAL FINISHED BUS, SAME-TAB INTERRUPTED CITY HANDOFF',JSON.stringify(before));
 if(incomplete){assert.equal(before.earlyDone,false);assert.equal(before.early?JSON.parse(before.early).kind:null,baseline?null:'arrival');console.log('CHECKPOINT BEFORE REAL OPENING SET DISPOSAL',before.early);}
 await page.evaluate(()=>sessionStorage.setItem('qa.bus.navigate','1'));
 await page.reload({waitUntil:'domcontentloaded',timeout:90000});await wait(()=>window.FreeWalk&&window.ringfighterGame?.store?.current());
 if(baseline){await page.locator('.first-menu[open][data-menu-page=home]').waitFor({timeout:90000});assert.equal(await page.locator('dialog.free-walk[open]').count(),0);assert.deepEqual(await page.evaluate(()=>({id:ringfighterGame.store.current().id,coins:ringfighterGame.store.wallet().coins})),{id:before.id,coins:before.coins});console.log('REPRODUCED real bus handoff interrupted on navigation classified as navigate: Home');return;}
 if(unsaved){await wait(()=>DreamScenes.playing==='dream_opening'&&DreamScenes.debug?.phase==='play',null,180000);assert.equal(await page.evaluate(()=>AdventureProgress.dreamDone(ringfighterGame.store.game(),'dream_arrival')),false);assert.equal(await page.locator('.first-menu[open]').count(),0);console.log('PASS incomplete arrival recovery replays real opening without falsely completing it');await page.evaluate(()=>DreamScenes.seek(14.85));}
 await wait(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy&&!DreamScenes.playing,null,180000);
 const after=await page.evaluate(()=>({id:ringfighterGame.store.current().id,coins:ringfighterGame.store.wallet().coins,story:FreeWalk.storyNow()?.step,city:FreeWalk.snapshot(),token:sessionStorage.getItem('gotr.adventure.handoff'),home:!!document.querySelector('.first-menu[open]'),map:!!document.querySelector('dialog.game-home[open]'),distance:Math.hypot(FreeWalk.snapshot().s.x-FreeWalk.qa.town.targets.bus_stop.x,FreeWalk.snapshot().s.z-FreeWalk.qa.town.targets.bus_stop.z)}));
 assert.equal(after.id,before.id);assert.equal(after.coins,before.coins);assert.equal(after.story,'dream_gym_talk');assert.equal(after.city.destination,'bruno');assert.equal(after.city.carry,'duffel');assert.equal(after.token,null);assert.equal(after.home,false);assert.equal(after.map,false);assert.ok(after.distance<1);assert.deepEqual(errors,[]);
 console.log('PASS actual bus to recovered city after navigation-classified reload, same career/wallet, correct bus stop and Bruno objective',JSON.stringify({id:after.id,coins:after.coins,distance:after.distance,story:after.story,token:after.token}));
 }finally{await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1});
