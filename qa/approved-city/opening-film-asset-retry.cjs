'use strict';
// Actual native browser script stall (or empty kit) on the real New Game path.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const {CareerStore}=require('../../career-progress.js');
(async()=>{
 const server=await serve();let browser,cancelFirst;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const landscape=process.argv.includes('--landscape');
  const p=await browser.newPage({viewport:landscape?{width:568,height:320}:{width:393,height:852},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await store.withWrite(()=>store.create('Opening film asset retry QA'));
  const baseline=process.argv.includes('--baseline'), empty=process.argv.includes('--empty-kit');
  const lang=process.argv.includes('--he')?'he':process.argv.includes('--ru')?'ru':'en';
  await p.addInitScript(({data,lang})=>{
   for(const [k,v] of data)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);
   localStorage.setItem('shadowbox-language',lang);
  },{data:[...data],lang});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  if(baseline){
   const {execFileSync}=require('node:child_process');
   for(const file of ['adventure/story/story-sets.js','adventure/story/dream-scenes.js']){
    const ref=process.env.GOTR_BASELINE_REF||'6e5cce7d6a954d4a6d707994e6f778bc27980a41';
    const body=execFileSync('git',['show',ref+':'+file],{encoding:'utf8'});
    await p.route('**/'+file+'*',r=>r.fulfill({contentType:'text/javascript',body}));
   }
  }
  let scripts=0;
  await p.route(/gloryland-map\.js(?:\?|$)/,async route=>{
   if(route.request().resourceType()!=='script'){await route.abort();return;}
   if(++scripts!==1){await route.continue();return;}
   if(empty){await route.fulfill({contentType:'text/javascript',headers:{'cache-control':'no-store'},body:'/* old cached copy did not expose a kit */'});return;}
   await new Promise(resolve=>{cancelFirst=resolve;});
   await route.abort().catch(()=>{});
  });
  const wait=(fn,timeout=90000)=>p.waitForFunction(fn,null,{timeout,polling:100});
  await p.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded',timeout:120000});
  await wait(()=>window.app?.engine?.coach?.anatomy&&window.ringfighterGame?.store?.current());
  await p.evaluate(()=>{const r=app.engine.renderer;r.render=()=>{};r.compile=()=>{};});
  const read=()=>p.evaluate(()=>{const s=ringfighterGame.store,g=s.game();return{
   id:s.current().id,coins:s.wallet().coins,story:g.adventure.story,arrival:AdventureProgress.dreamDone(g,'dream_arrival')};});
  const original=await read();assert.equal(original.arrival,false);
  await p.locator('.first-menu [data-entry=adventure]').tap();
  await p.locator('.first-menu [data-adventure-action=new]').tap();
  await wait(()=>DreamScenes.playing==='dream_opening',35000);
  const before=await read();assert.equal(before.arrival,false);
  assert.notEqual(before.id,original.id,'New Game intentionally creates its own player before the film');
  console.log('Mounted opening; script requests',scripts);
  const d=p.locator('dialog.dream-scene[open]'),retry=d.locator('.dream-load-retry');
  if(baseline){
   await p.waitForTimeout(11000);
   assert.equal(await retry.count(),0);assert.equal(scripts,1);
   assert.equal(await p.evaluate(()=>DreamScenes.debug?.phase),'load');
   assert.deepEqual(await read(),before);
   console.log('REPRO: the real story kit request remained stalled with no retry at 11 seconds');
   return;
  }
  const visibleAt=Date.now();await retry.waitFor({state:'visible',timeout:15000});
  if(!empty)assert.ok(Date.now()-visibleAt<13000,'bounded wait exposes a real retry');
  assert.equal(scripts,1,'no blind background loop');
  assert.equal(await retry.textContent(),{en:'Retry scene',he:'לנסות שוב',ru:'Повторить загрузку'}[lang]);
  assert.equal(await d.getAttribute('dir'),'ltr');
  assert.equal(await d.locator('.dream-skip').isEnabled(),true);
  assert.equal(await d.locator('.story-busy').isVisible(),false);
  assert.match(await d.evaluate(e=>getComputedStyle(e,'::before').backgroundImage),/logo-gloves\.svg\?v=2026111101/);
  assert.deepEqual(await read(),before,'network failure does not act like Skip');
  const b=await retry.boundingBox(),v=p.viewportSize();
  assert.ok(b.height>=44&&b.width>=100&&b.y+b.height<=v.height&&b.x+b.width<=v.width,'native recovery button is visible and usable');
  if(process.env.GOTR_RECOVERY_SHOT)await p.screenshot({path:process.env.GOTR_RECOVERY_SHOT,timeout:15000});
  await Promise.all([p.waitForRequest(r=>r.url().includes('gloryland-map.js')&&r.url().includes('storyRetry='),{timeout:10000}),retry.tap()]);
  await wait(()=>DreamScenes.playing==='dream_opening'&&['play','map'].includes(DreamScenes.debug?.phase));
  assert.equal(scripts,2);
  assert.equal(await retry.isVisible(),false);assert.equal(await d.count(),1);
  assert.deepEqual(await read(),before);
  assert.deepEqual(errors,[]);
  console.log('PASS actual opening story kit '+(empty?'missing namespace':'network stall')+', '+lang+' native Retry, profile and progress untouched');
 }finally{cancelFirst?.();if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
