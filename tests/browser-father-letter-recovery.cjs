'use strict';
// Native recovery from the observed post-arrival failed-journal state.
// The career is seeded through real domain actions; no claim of unseeded opening/reload.
const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
const [root,mode='baseline']=process.argv.slice(2);
const {CareerStore}=require(path.resolve(root,'career-progress.js'));
const C=require(path.resolve(root,'adventure/free-walk/free-walk-core.js'));
const {serve}=require(path.resolve(root,'qa/free-walk-city/serve.cjs'));
(async()=>{
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio']});
  const page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block',reducedMotion:'reduce'});
  const data=new Map(),seed=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await seed.withWrite(()=>seed.create('Disposable recovered arrival QA'));
  const a=await seed.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'});assert(a.ok,a.error);
  const id=seed.current().id,coins=seed.wallet().coins,x=107.67316625585136,z=-114.87880859511642,ry=1.62810866088442;
  data.set('gotr.adv.intro.'+id,'1');
  data.set(C.saveKey(id),JSON.stringify({x,z,ry,t:Date.now()}));
  data.set(C.walkKey(id),JSON.stringify({step:'dream_gym_talk',phase:'walk',open:true,x,z,ry,t:Date.now()}));
  assert.equal(data.get('gotr.mystery.v2.'+id),undefined);
  await page.addInitScript(items=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});for(const [k,v] of items)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);localStorage.setItem('shadowbox-language','en');},[...data]);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:90000});
  await page.waitForFunction(()=>window.FreeWalk&&window.FreeWalkTown&&window.StoryScenes&&window.app?.engine?.renderer&&document.querySelector('.first-menu[open]'),null,{timeout:120000});
  // Renderer work only, not controls, routing, journal state or simulation.
  await page.evaluate(()=>{app.engine.renderer.render=()=>{};app.engine.renderer.compile=()=>{};});
  const snap=()=>page.evaluate(()=>{const id=ringfighterGame.store.current().id,city=FreeWalk.snapshot();return {
   id,coins:ringfighterGame.store.wallet().coins,done:AdventureProgress.dreamDone(ringfighterGame.store.game(),'dream_arrival'),
   gym:AdventureProgress.dreamDone(ringfighterGame.store.game(),'dream_gym_talk'),step:FreeWalk.storyNow()?.step,position:city?.s,
   walk:city?.walk,ticket:city?.ticket,book:JSON.parse(localStorage.getItem('gotr.mystery.v2.'+id)||'null'),
   journalOpen:!!document.querySelector('[data-cm-panel]:not([hidden])'),map:!!city?.mapOpen
  }});
  const before=await snap();assert.equal(before.id,id);assert.equal(before.done,true);assert.equal(before.gym,false);assert.equal(before.book,null);assert.equal(before.coins,coins);
  await page.locator('.first-menu [data-entry=adventure]').tap({timeout:60000});
  await page.locator('.first-menu [data-adventure-action=continue]').tap({timeout:60000});
  await page.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy&&!DreamScenes.playing,null,{timeout:180000});
  await page.locator('[data-cm-journal]').waitFor({state:'visible',timeout:60000});
  const later=await snap();console.log('ACTUAL CONTINUE FROM SEEDED FAILED-WRITE STATE',JSON.stringify(later));
  assert.equal(later.id,id);assert.equal(later.coins,coins);assert.equal(later.done,true);assert.equal(later.gym,false);assert.equal(later.step,'dream_gym_talk');assert.equal(later.walk,'dream_gym_talk');assert.equal(later.ticket,'dream_gym_talk');
  assert.equal(later.journalOpen,false);assert.equal(later.map,false);
  assert(Math.hypot(later.position.x-x,later.position.z-z)<.05,JSON.stringify(later.position));
  const journal=page.locator('[data-cm-journal]');await journal.tap({timeout:60000});
  const panel=page.locator('[data-cm-panel]:not([hidden])');await panel.waitFor({state:'visible',timeout:60000});
  if(mode==='baseline'){
   assert.equal(later.book,null);assert.equal(await panel.locator('[data-cm-clue=father_letter]').count(),0);
   assert.match(await panel.textContent(),/Look for amber evidence stands/);
   await panel.locator('[data-cm-close]').tap({timeout:60000});
   console.log('REPRODUCED actual ordinary Continue, missing father letter after failed journal state.');
  }else{
   assert.deepEqual(later.book.found,['father_letter']);
   const father=panel.locator('[data-cm-clue=father_letter]');await father.waitFor({state:'visible',timeout:60000});
   await page.waitForFunction(()=>document.querySelector('.cm-father-art')?.naturalWidth===1155,null,{timeout:30000});
   await panel.locator('[data-cm-continue-walk=bruno]').tap({timeout:60000});
   console.log('PASS actual ordinary Continue restores the letter quietly; real journal opens existing artwork and returns to same street.');
  }
  await panel.waitFor({state:'hidden',timeout:60000});
  const after=await snap();assert.equal(after.id,id);assert.equal(after.coins,coins);assert.equal(after.journalOpen,false);assert.equal(after.map,false);assert.equal(after.ticket,'dream_gym_talk');assert.deepEqual(after.position,later.position);
  assert.deepEqual(after.book,later.book);assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
