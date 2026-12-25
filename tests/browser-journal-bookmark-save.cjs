'use strict';
// Domain-seeded post-Market career; real Continue, Journal and bookmark touch.
// Deny only the exact journal write, not the career store or any gameplay.
const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
const [root,mode='baseline']=process.argv.slice(2),lang=process.env.GOTR_BOOKMARK_LANG||'en';
const A=require(path.resolve(root,'adventure-progress.js'));
const {CareerStore}=require(path.resolve(root,'career-progress.js'));
const C=require(path.resolve(root,'adventure/free-walk/free-walk-core.js'));
const {serve}=require(path.resolve(root,'qa/free-walk-city/serve.cjs'));
const msg={en:'The bookmark could not be saved. Try again.',he:'לא ניתן לשמור את הסימון. כדאי לנסות שוב.',ru:'Не удалось сохранить закладку. Повторите попытку.'}[lang];
(async()=>{
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio']});
  const page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block',reducedMotion:'reduce'});
  const data=new Map(),seed=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await seed.withWrite(()=>seed.create('Disposable Journal Bookmark QA'));
  // Valid completed Market story, including first fight outcome and gym shift.
  seed.transaction(()=>{const a=seed.game().adventure;a.story.done=A.dreamSteps.slice(0,A.dreamSteps.indexOf('market_robber')+1);a.story.firstBrick='lost';a.missions.clean_gym={stars:3,plays:1,value:75};});
  assert.equal(A.dreamDone(seed.game(),'market_robber'),true);
  const id=seed.current().id,coins=seed.wallet().coins,key='gotr.mystery.v2.'+id;
  const x=107.67316625585136,z=-114.87880859511642,ry=1.62810866088442;
  const journal={found:['father_letter','medal'],pins:[],deduced:[],theory:'Keep these notes.'};
  data.set('gotr.adv.intro.'+id,'1');
  data.set(C.saveKey(id),JSON.stringify({x,z,ry,t:Date.now()}));
  data.set(C.walkKey(id),JSON.stringify({step:'buy_heavy_bag',phase:'walk',open:true,x,z,ry,t:Date.now()}));
  data.set(key,JSON.stringify(journal));
  await page.addInitScript(({items,key,lang})=>{
   Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});
   for(const [k,v] of items)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);
   localStorage.setItem('shadowbox-language',lang);
   window.qaBookmark={fail:false,attempts:[]};
   const original=Storage.prototype.setItem;
   Storage.prototype.setItem=function(k,v){
    if(this===localStorage&&k===key&&window.qaBookmark.fail){
     window.qaBookmark.attempts.push(JSON.parse(String(v)));
     throw new DOMException('QA journal write denial','QuotaExceededError');
    }
    return original.call(this,k,v);
   };
  },{items:[...data],key,lang});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:90000});
  await page.waitForFunction(()=>window.FreeWalk&&window.FreeWalkTown&&window.StoryScenes&&window.app?.engine?.renderer&&document.querySelector('.first-menu[open]'),null,{timeout:120000});
  // Reduce software-renderer cost only. All native touch, route and journal state remain real.
  await page.evaluate(()=>{app.engine.renderer.render=()=>{};app.engine.renderer.compile=()=>{};});
  const snap=()=>page.evaluate(()=>{const st=ringfighterGame.store,id=st.current().id,f=FreeWalk.snapshot();return {id,coins:st.wallet().coins,gear:st.game().gear,story:st.game().adventure.story,position:f?.s,walk:f?.walk,ticket:f?.ticket,map:f?.mapOpen,book:JSON.parse(localStorage.getItem('gotr.mystery.v2.'+id)||'null'),denied:qaBookmark.attempts};});
  await page.locator('.first-menu [data-entry=adventure]').tap({timeout:60000});
  await page.locator('.first-menu [data-adventure-action=continue]').tap({timeout:60000});
  await page.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy&&!StoryScenes.playing&&!DreamScenes.playing,null,{timeout:180000});
  const before=await snap();assert.equal(before.id,id);assert.equal(before.coins,coins);assert.deepEqual(before.book,journal);assert.equal(before.map,false);
  assert(Math.hypot(before.position.x-x,before.position.z-z)<.05,JSON.stringify(before));
  const icon=page.locator('[data-cm-journal]'),panel=page.locator('[data-cm-panel]:not([hidden])'),pin=panel.locator('[data-cm-pin=medal]'),warning=panel.locator('#cm-bookmark-save-error');
  const open=async()=>{await icon.tap({timeout:60000});await panel.locator('[data-cm-clue=medal]').waitFor({state:'visible',timeout:60000});assert.equal(await panel.getAttribute('lang'),lang);};
  const close=async()=>{await panel.locator('[data-cm-close]').tap({timeout:60000});await panel.waitFor({state:'hidden',timeout:60000});};
  const fail=async()=>page.evaluate(()=>{qaBookmark.fail=true});
  const allow=async()=>page.evaluate(()=>{qaBookmark.fail=false});
  const unchanged=async expected=>{const state=await snap();assert.deepEqual(state.book,{...journal,pins:expected});assert.equal(state.id,before.id);assert.equal(state.coins,before.coins);assert.deepEqual(state.gear,before.gear);assert.deepEqual(state.story,before.story);assert.deepEqual(state.position,before.position);assert.equal(state.walk,before.walk);assert.equal(state.ticket,before.ticket);assert.equal(state.map,false);return state;};
  const assertFeedback=async()=>{
   if(mode==='baseline'){
    assert.equal(await warning.count(),0);
    assert.equal(await panel.getByRole('alert').count(),0);
   }else{
    await warning.waitFor({state:'visible',timeout:60000});assert.equal(await warning.textContent(),msg);
    assert.equal(await warning.getAttribute('role'),'alert');assert.equal(await pin.getAttribute('aria-describedby'),'cm-bookmark-save-error');
    const seen=await warning.evaluate(n=>{const b=n.getBoundingClientRect(),p=n.closest('.cm-book-page').getBoundingClientRect(),c=n.nextElementSibling.getBoundingClientRect();return b.top>=p.top-1&&b.bottom<=Math.min(c.top,p.bottom)+1;});
    assert.equal(seen,true,'localized failure should be visible directly above the retryable bookmark action');
   }
  };
  await open();assert.equal(await pin.getAttribute('aria-pressed'),'false');
  await fail();await pin.tap({timeout:60000});let s=await unchanged([]);
  assert.equal(await pin.getAttribute('aria-pressed'),'false');assert.deepEqual(s.denied,[{...journal,pins:['medal']}]);
  await assertFeedback();
  console.log('ACTUAL DENIED BOOKMARK',JSON.stringify({mode,lang,feedback:await warning.count(),denied:s.denied,persisted:s.book}));
  await allow();await pin.tap({timeout:60000});assert.equal(await pin.getAttribute('aria-pressed'),'true');assert.equal(await warning.count(),0);await unchanged(['medal']);
  await close();await open();assert.equal(await pin.getAttribute('aria-pressed'),'true');assert.equal(await warning.count(),0);
  await fail();await pin.tap({timeout:60000});s=await unchanged(['medal']);
  assert.equal(await pin.getAttribute('aria-pressed'),'true');assert.deepEqual(s.denied,[{...journal,pins:['medal']},journal]);
  await assertFeedback();
  console.log('ACTUAL DENIED REMOVE BOOKMARK',JSON.stringify({mode,lang,feedback:await warning.count(),denied:s.denied,persisted:s.book}));
  await allow();await pin.tap({timeout:60000});assert.equal(await pin.getAttribute('aria-pressed'),'false');assert.equal(await warning.count(),0);await unchanged([]);
  await close();await unchanged([]);assert.deepEqual(errors,[]);
  console.log(mode==='baseline'?'REPRODUCED silent failed bookmark and failed removal; neither is acknowledged in the journal.':'PASS real denied bookmark and removal show feedback, native retry persists, same street/career/wallet/notes.');
 }finally{await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
