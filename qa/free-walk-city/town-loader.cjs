'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs'),{CareerStore}=require('../../career-progress.js');
const out=process.argv[2],fallback=process.argv.includes('--fallback'),quiet=process.argv.includes('--reduced');
(async()=>{
 const server=await serve(),port=server.address().port;
 const browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 try{
  const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:quiet?'reduce':'no-preference'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const db=new Map(),store=new CareerStore({getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,String(v)),removeItem:k=>db.delete(k)});
  await store.withWrite(()=>store.create('Unified Loader QA'));
  assert.ok((await store.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
  await p.addInitScript(({key,value})=>{
   if(!localStorage.getItem(key))localStorage.setItem(key,value);
   localStorage.setItem('shadowbox-language','he');
   Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});
  },{key:store.key,value:db.get(store.key)});
  if(fallback) await p.route(/town-loader-scarlet-hook\.webp(?:\?|$)/,r=>r.abort());
  let head;
  await p.route(/\/three\.min\.js(?:\?|$)/,async r=>{await new Promise(resolve=>{head=resolve;});await r.continue();},{times:1});
  const origin='http://127.0.0.1:'+port;
  await p.goto(origin+'/',{waitUntil:'commit',timeout:120000});
  console.log('Committed document');
  const bootCard=p.locator('#gotr-boot-cover .gotr-loading-card');
  const art=card=>card.locator('.gotr-loading-render');
  const getPose=card=>art(card).getAttribute('data-pose');
  const prove=async card=>{
   await card.waitFor({state:'visible',timeout:15000});
   console.log('Visible',await card.evaluate(e=>e.parentElement.id||e.className));
   const px=await card.boundingBox(); assert.ok(px.width>240&&px.width<300);
   await card.locator('.gotr-loading-art').waitFor({state:'visible'});
   if(fallback){assert.match(await art(card).evaluate(e=>getComputedStyle(e).backgroundImage), /scarlet-first/);assert.equal(await getPose(card),'0');}
   else{
    await card.locator('[data-atlas=ready] img').waitFor({state:'attached',timeout:15000});
    assert.equal(await art(card).locator('img').evaluate(async img=>{await img.decode();return img.naturalWidth;}),1536);
    const a=await getPose(card);
    console.log('Atlas decoded',a);
    if(quiet){await p.waitForTimeout(450);assert.equal(await getPose(card),'0');}
    else {await p.waitForFunction(({a,root})=>document.querySelector(root+' .gotr-loading-render')?.dataset.pose!==a,{a,root:await card.evaluate(e=>e.closest('#gotr-boot-cover')?'#gotr-boot-cover':'.fw-notice')},{polling:100,timeout:16000});}
   }
   return px;
  };
  const save=async name=>{if(out){fs.mkdirSync(out,{recursive:true});await p.screenshot({path:path.join(out,name+'.png'),timeout:25000});}};
  const bootBox=await prove(bootCard);
  assert.equal(await bootCard.locator('.gotr-loading-title').textContent(),'טוען…');
  assert.equal(await p.evaluate(()=>!!window.THREE),false,'visible before vendor load');
  console.log('Cold boot uses approved art before vendor loads');
  assert.equal(typeof head,'function');head();await p.waitForLoadState('domcontentloaded',{timeout:120000});
  await p.waitForFunction(()=>window.FreeWalkTown&&window.ringfighterGame?.store?.current()&&app.engine.coach?.anatomy,null,{timeout:120000});
  await p.locator('#gotr-boot-cover').waitFor({state:'detached'});
  console.log('Game ready; boot cover removed');
  // Stall only the existing warm-up callback long enough to inspect the UI;
  // the original constructor and GPU warm-up are then executed unchanged.
  const hold=()=>p.evaluate(()=>{
   const api=FreeWalkTown,prepare=api.prepare;
   api.prepare=async(timeout,progress)=>{
    if(!progress)return prepare?.(timeout);
    api.prepare=prepare;await prepare?.(timeout,progress);progress(1);
    await new Promise(resolve=>{window.qaReleaseTown=resolve;});
   };
  });
  await hold();
  async function activate(s){
    const button=p.locator(s);
    await button.waitFor({state:'visible',timeout:90000});
    try{await button.tap({timeout:12000});return 'touch';}
    catch(error){
     // A touch may already have completed even if SwiftShader is too busy
     // to return the action result. Never fire the handler twice.
     if(!(await button.count()))return 'touch (menu advanced)';
     await button.evaluate(e=>e.click(),undefined,{timeout:5000});return 'DOM';
    }
  }
  const entry=await activate('.first-menu[open] [data-entry=adventure]');
  const next=await activate('.first-menu[open] [data-adventure-action=continue]');
  const town=p.locator('.fw-notice[data-phase=loading]');
  await p.waitForFunction(()=>window.qaReleaseTown&&document.querySelector('.fw-town-progress')?.value===30,null,{timeout:120000});
  const townBox=await prove(town);
  assert.ok(Math.abs(townBox.y-bootBox.y)<=1,JSON.stringify({townBox,bootBox}));
  assert.ok(Math.abs(townBox.width-bootBox.width)<=1);
  for(const [l,title] of [['he','טוען…'],['ru','Загрузка…'],['en','Loading…']]){
   await p.evaluate(l=>app.setLanguage(l),l);
   assert.equal(await town.locator('.gotr-loading-title').textContent(),title);
   assert.equal(await town.locator('progress').getAttribute('aria-label'),title);
   assert.equal(await town.locator('.fw-town-percent').textContent(),'30%');
  }
  await p.evaluate(()=>app.setLanguage('he'));
  await save('city-load');
  await p.evaluate(()=>{const f=window.qaReleaseTown;delete window.qaReleaseTown;f();});
  await p.waitForFunction(()=>window.FreeWalk?.playing&&!document.querySelector('.fw-notice')?.checkVisibility(),null,{timeout:120000});
  // Warm repeat: cached models and image, no test hold or forced timer.
  const warm=await p.evaluate(async()=>{FreeWalk.close('quiet');const t=performance.now();
    const ok=await FreeWalk.open({arrivalStart:true,quality:'low'});
    return {ok,ms:Math.round(performance.now()-t),covered:!!document.querySelector('.fw-notice')?.checkVisibility()};});
  assert.ok(warm.ok&&!warm.covered,JSON.stringify(warm));
  await p.evaluate(()=>app.engine.renderer.domElement.dispatchEvent(new Event('webglcontextlost',{cancelable:true})));
  assert.equal(await p.locator('.fw-notice').getAttribute('data-phase'),'lost');
  assert.ok(!(await p.locator('.fw-notice .gotr-loading-art').isVisible()),'renderer loss shows only a message');
  await p.evaluate(()=>app.engine.renderer.domElement.dispatchEvent(new Event('webglcontextrestored')));
  assert.ok(!(await p.locator('.fw-notice').isVisible()),'existing renderer recovery dismisses the notice');
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({input:[entry,next],cold:bootBox,town:townBox,warm,fallback,reduced:quiet}));
 }finally{await browser.close();server.closeAllConnections();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
