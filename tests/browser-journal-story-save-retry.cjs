'use strict';
// Domain-seeded post-Market career; real Continue and Journal touch.
// Deny only the exact journal write, not the career store or any gameplay.
const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
const [root,mode='baseline']=process.argv.slice(2),lang=process.env.GOTR_STORY_JOURNAL_LANG||'en';
const A=require(path.resolve(root,'adventure-progress.js'));
const {CareerStore}=require(path.resolve(root,'career-progress.js'));
const C=require(path.resolve(root,'adventure/free-walk/free-walk-core.js'));
const {serve}=require(path.resolve(root,'qa/free-walk-city/serve.cjs'));
(async()=>{
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio']});
  const page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block',reducedMotion:'reduce'});
  const data=new Map(),seed=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await seed.withWrite(()=>seed.create('Disposable Journal Story Save QA'));
  // Valid completed Market story, including first fight outcome and gym shift.
  seed.transaction(()=>{const a=seed.game().adventure;a.story.done=A.dreamSteps.slice(0,A.dreamSteps.indexOf('market_robber')+1);a.story.firstBrick='lost';a.missions.clean_gym={stars:3,plays:1,value:75};});
  assert.equal(A.dreamDone(seed.game(),'market_robber'),true);
  const id=seed.current().id,coins=seed.wallet().coins,key='gotr.mystery.v2.'+id;
  const x=107.67316625585136,z=-114.87880859511642,ry=1.62810866088442;
  const journal={found:['father_letter'],pins:[],deduced:[],theory:'Keep these notes.'};
  data.set('gotr.adv.intro.'+id,'1');
  data.set(C.saveKey(id),JSON.stringify({x,z,ry,t:Date.now()}));
  data.set(C.walkKey(id),JSON.stringify({step:'buy_heavy_bag',phase:'walk',open:true,x,z,ry,t:Date.now()}));
  data.set(key,JSON.stringify(journal));
  await page.addInitScript(({items,key,lang})=>{
   Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});
   for(const [k,v] of items)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);
   localStorage.setItem('shadowbox-language',lang);
   window.qaStoryJournal={fail:true,attempts:[]};
   const original=Storage.prototype.setItem;
   Storage.prototype.setItem=function(k,v){
    if(this===localStorage&&k===key){
     window.qaStoryJournal.attempts.push({denied:qaStoryJournal.fail,book:JSON.parse(String(v))});
     if(qaStoryJournal.fail)throw new DOMException('QA journal write denial','QuotaExceededError');
    }
    return original.call(this,k,v);
   };
  },{items:[...data],key,lang});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:90000});
  await page.waitForFunction(()=>window.FreeWalk&&window.FreeWalkTown&&window.StoryScenes&&window.app?.engine?.renderer&&document.querySelector('.first-menu[open]'),null,{timeout:120000});
  // Reduce software-renderer cost only. All native touch, route and journal state remain real.
  await page.evaluate(()=>{app.engine.renderer.render=()=>{};app.engine.renderer.compile=()=>{};});
  const snap=()=>page.evaluate(()=>{const st=ringfighterGame.store,id=st.current().id,f=FreeWalk.snapshot();return {id,coins:st.wallet().coins,gear:st.game().gear,story:st.game().adventure.story,position:f?.s,walk:f?.walk,ticket:f?.ticket,map:f?.mapOpen,book:JSON.parse(localStorage.getItem('gotr.mystery.v2.'+id)||'null'),denied:qaStoryJournal.attempts};});
  await page.locator('.first-menu [data-entry=adventure]').tap({timeout:60000});
  await page.locator('.first-menu [data-adventure-action=continue]').tap({timeout:60000});
  await page.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy&&!StoryScenes.playing&&!DreamScenes.playing,null,{timeout:180000});
  const before=await snap();assert.equal(before.id,id);assert.equal(before.coins,coins);assert.deepEqual(before.book,journal);assert.equal(before.map,false);
  assert(Math.hypot(before.position.x-x,before.position.z-z)<.05,JSON.stringify(before));
  const after={...journal,found:['father_letter','medal']};
  assert.ok(before.denied.length>=1,'actual failed automatic Market journal save');
  assert.ok(before.denied.every(x=>x.denied&&JSON.stringify(x.book)===JSON.stringify(after)));
  const icon=page.locator('[data-cm-journal]'),panel=page.locator('[data-cm-panel]:not([hidden])');
  assert.equal(await panel.count(),0,'ordinary Continue must not automatically open the Journal');
  await icon.tap({timeout:60000});
  await panel.locator('[data-cm-clue=medal]').waitFor({state:'visible',timeout:60000});
  assert.equal(await panel.getAttribute('lang'),lang);
  assert.deepEqual((await snap()).book,journal,'medal visible only in memory while write denied');
  console.log('ACTUAL FAILED AUTOMATIC MEDAL SAVE',JSON.stringify({mode,lang,saved:(await snap()).book,attempts:(await snap()).denied}));
  await panel.locator('[data-cm-close]').tap({timeout:60000});await panel.waitFor({state:'hidden',timeout:60000});
  const deniedCount=(await snap()).denied.length;
  await page.evaluate(()=>{qaStoryJournal.fail=false});
  // The bounded city tick retry is automatic; do not pin or edit notes.
  if(mode==='baseline'){
   await page.waitForTimeout(6500);
   const s=await snap();assert.deepEqual(s.book,journal);assert.equal(s.denied.length,deniedCount);
  }else{
   await page.waitForFunction(({key})=>JSON.parse(localStorage.getItem(key)).found.includes('medal'),{key},{timeout:15000});
   const s=await snap();assert.deepEqual(s.book,after);assert.equal(s.denied.filter(x=>!x.denied).length,1);
   await page.waitForTimeout(5500);
   assert.equal((await snap()).denied.filter(x=>!x.denied).length,1,'stop writes after successful recovery');
  }
  const final=await snap();
  assert.equal(final.id,before.id);assert.equal(final.coins,before.coins);assert.deepEqual(final.gear,before.gear);
  assert.deepEqual(final.story,before.story);assert.deepEqual(final.position,before.position);assert.equal(final.walk,before.walk);assert.equal(final.ticket,before.ticket);assert.equal(final.map,false);
  assert.equal(await panel.count(),0,'background retry never opens the Journal');
  await icon.tap({timeout:60000});await panel.locator('[data-cm-clue=medal]').waitFor({state:'visible',timeout:60000});
  await panel.locator('[data-cm-close]').tap({timeout:60000});await panel.waitFor({state:'hidden',timeout:60000});
  assert.deepEqual(errors,[]);
  console.log(mode==='baseline'?'REPRODUCED visible automatic medal never persisted after storage recovery.':'PASS automatic Market medal persisted after transient denial without user bookmark/note edit, same route/career/wallet; no repeated write.',JSON.stringify({mode,lang,book:final.book,attempts:final.denied}));
 }finally{await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
