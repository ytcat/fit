'use strict';
// Native city entry from Home on a disposable installed profile. Only the
// map script request is held; city simulation, save and WebGL build are real.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {serve}=require('../free-walk-city/serve.cjs');
const {CareerStore}=require('../../career-progress.js');
(async()=>{
 const baseline=process.argv.includes('--baseline'),lost=process.argv.includes('--cancel-lost'),cancel=lost||process.argv.includes('--cancel'),empty=process.argv.includes('--partial');
 const lang=process.argv.includes('--he')?'he':process.argv.includes('--ru')?'ru':'en';
 const viewport=process.argv.includes('--landscape')?{width:568,height:320}:{width:393,height:852};
 const profile30=process.argv.includes('--profile-30');
 const server=await serve();let browser;const releases=[];
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  const p=await browser.newPage({viewport,deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await store.withWrite(()=>store.create('City Map Retry QA'));
  assert.ok((await store.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
  await p.addInitScript(({data,lang})=>{
   for(const [k,v] of data)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);
   localStorage.setItem('shadowbox-language',lang);
   Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});
  },{data:[...data],lang});
  let prefetch=0,held=0,retries=0;
  if(!profile30)await p.route(/\/gloryland-map\.js(?:\?|$)/,async route=>{
   if(route.request().resourceType()!=='script'){prefetch++;await route.abort();return;}
   if(new URL(route.request().url()).searchParams.has('storyRetry')){retries++;await route.continue();return;}
   held++;
   if(empty){await route.fulfill({contentType:'text/javascript',headers:{'cache-control':'no-store'},body:'window.GlorylandMap={kit:{}};'});return;}
   await new Promise(resolve=>releases.push(resolve));
   await route.abort().catch(()=>{});
  });
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const wait=(fn,ms=120000)=>p.waitForFunction(fn,null,{timeout:ms,polling:120});
  await p.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded'});
  await wait(()=>window.app?.engine?.coach?.anatomy&&window.ringfighterGame?.store?.current()&&document.querySelector('#freeWalkBtn'));
  const read=()=>p.evaluate(()=>{const s=ringfighterGame.store,g=s.game(),id=s.current().id;return {
   id,coins:s.wallet().coins,story:g.adventure.story,missions:g.adventure.missions,walk:localStorage.getItem(FreeWalkCore.saveKey(id))};});
  // This is the walkable saved spot observed from the original ordinary
  // Continue flow. Retry must not silently spawn somewhere else.
  await p.evaluate(()=>localStorage.setItem(FreeWalkCore.saveKey(ringfighterGame.store.current().id),JSON.stringify({x:107.67,z:-114.88,ry:1.628,t:42})));
  const before=await read();assert.equal(await p.evaluate(()=>!!window.GlorylandMap?.build),false);
  if(profile30)await p.evaluate(()=>{
   const t0=performance.now(),build=FreeWalkTown.build;
   const bench=window.city30Profile={builds:[],longTasks:[]};
   try{
    bench.observer=new PerformanceObserver(entries=>{
     for(const e of entries.getEntries())bench.longTasks.push([Math.round(e.startTime-t0),Math.round(e.duration)]);
    });bench.observer.observe({entryTypes:['longtask']});
   }catch{}
   FreeWalkTown.build=function(...args){
    const t=performance.now(),progress=document.querySelector('.fw-town-progress')?.value??null;
    try{return Reflect.apply(build,this,args);}finally{
     bench.builds.push({atMs:Math.round(t-t0),durationMs:Math.round(performance.now()-t),progress,quality:args[0]?.quality});
    }
   };
  });
  await p.locator('.first-menu[open] [data-entry=adventure]').tap();
  await p.locator('.first-menu[open] [data-adventure-action=continue]').tap();
  const d=p.locator('dialog.free-walk[open]'),retry=d.locator('.fw-map-retry'),back=d.locator('.fw-map-back');
  if(profile30){
   await wait(()=>!!FreeWalk.snapshot()?.town&&!FreeWalk.snapshot()?.busy&&document.querySelector('.fw-notice')?.hidden);
   const report=await p.evaluate(()=>{
    const b=window.city30Profile,s=FreeWalk.snapshot();
    b.observer?.disconnect();return{calls:b.builds,longTasks:b.longTasks,town:s.town?.build,x:s.s.x,z:s.s.z};
   });
   assert.equal(report.calls.length,1);assert.equal(report.calls[0].progress,30);
   assert.deepEqual(errors,[]);
   console.log('MEASURED native healthy City: 30% synchronous build; Chromium software renderer only',JSON.stringify(report));
   return;
  }
  if(empty)await d.waitFor({state:'visible'}); // the bad reply can fail before the first loading paint
  else await d.locator('.fw-notice[data-phase=loading]').waitFor({state:'visible'});
  console.log('Mounted native City from Home',JSON.stringify({held,retries,prefetch}));
  if(baseline){
   await p.waitForTimeout(11500);
   assert.equal(await d.count(),1);
   assert.equal(await retry.count(),0);
   assert.ok(held>=1);assert.equal(retries,0);
   assert.equal(await d.locator('progress').getAttribute('value'),'0');
   assert.equal(await p.evaluate(()=>!!FreeWalk.snapshot()?.town),false);
   assert.deepEqual(await read(),before);
   console.log('REPRO: a held actual city map leaves the dedicated City overlay at 0% after 11.5s, with no Retry');
   return;
  }
  await retry.waitFor({state:'visible',timeout:14500});
  assert.equal(held,1,'city and art preparation share one pending request');
  assert.equal(retries,0,'no automatic retry loop in City');
  assert.deepEqual(await read(),before);
  assert.equal(await retry.textContent(),{en:'Retry city',he:'לטעון שוב',ru:'Загрузить снова'}[lang]);
  assert.equal(await d.evaluate(e=>getComputedStyle(e).direction),'ltr');
  for(const btn of [retry,back]){
   const b=await btn.boundingBox();assert.ok(b.height>=44&&b.y>=0&&b.y+b.height<=viewport.height&&b.x>=0&&b.x+b.width<=viewport.width);
  }
  if(process.env.GOTR_CITY_RECOVERY_SHOT)await p.screenshot({path:process.env.GOTR_CITY_RECOVERY_SHOT});
  if(cancel){
   if(lost){
    await p.evaluate(()=>{const ext=app.engine.renderer.getContext().getExtension('WEBGL_lose_context');if(!ext)throw Error('real context loss unavailable');ext.loseContext();});
    await d.locator('.fw-notice[data-phase=lost]').waitFor({state:'visible'});
    assert.equal(await retry.isVisible(),false);
    assert.equal(await back.isVisible(),true,'Back remains tappable even without WebGL');
   }
   await back.tap();
   await d.waitFor({state:'detached'});
   await p.locator('.first-menu[open]').waitFor({state:'visible'});
   assert.equal(await p.evaluate(()=>FreeWalk.playing),false);
   assert.deepEqual(await read(),before);
   assert.equal(retries,0);
   console.log('PASS native Back to menu preserves current player, wallet, story and location, '+lang+(lost?' with real WebGL loss':''));
  }else{
   await Promise.all([p.waitForRequest(r=>r.url().includes('storyRetry='),{timeout:10000}),retry.tap()]);
   await wait(()=>!!FreeWalk.snapshot()?.town&&!FreeWalk.snapshot()?.busy&&document.querySelector('.fw-notice')?.hidden);
   assert.equal(retries,1);assert.equal(await d.count(),1);
   assert.equal(await retry.isVisible(),false);
   const {walk:then,...previous}=before,{walk:now,...current}=await read();
   assert.deepEqual(current,previous,'Retry does not modify the profile, wallet or story');
   const a=JSON.parse(then),b=JSON.parse(now);
   assert.deepEqual([b.x,b.z,b.ry],[a.x,a.z,a.ry],'normal city autosave preserves the exact resume point');
   console.log('PASS native City Retry opens the ready street and preserves the profile, wallet, story and location, '+lang);
  }
  assert.deepEqual(errors,[]);
 }finally{
  for(const resolve of releases)resolve();
  if(browser)await browser.close();
  server.closeAllConnections();await new Promise(r=>server.close(r));
 }
})().catch(err=>{console.error(err);process.exitCode=1;});
