'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const {chromium}=require('playwright'), {serve}=require('./serve.cjs'), {CareerStore}=require('../../career-progress.js');
const out=process.argv[2], reduced=process.argv.includes('--reduced');
(async()=>{
 const server=await serve();
 const browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 try{
  const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:reduced?'reduce':'no-preference'});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error('page:',e.message);});
  const db=new Map(), store=new CareerStore({getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,String(v)),removeItem:k=>db.delete(k)});
  await store.withWrite(()=>store.create('Town Loader QA'));
  assert.ok((await store.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
  await p.addInitScript(({key,value})=>{
   if(!localStorage.getItem(key))localStorage.setItem(key,value);
   localStorage.setItem('shadowbox-language','en');
   Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});
  },{key:store.key,value:db.get(store.key)});
  await p.goto('http://127.0.0.1:'+server.address().port+'/?townLoaderQA=1',{waitUntil:'domcontentloaded',timeout:120000});
  await p.waitForFunction(()=>window.FreeWalkTown&&window.ringfighterGame?.store?.current()&&app.engine.coach?.anatomy,null,{timeout:120000});
  // Hold the real town constructor at predictable progress while inspecting
  // the loader, then restore and run through to the actual street.
  await p.evaluate(()=>{
   const api=FreeWalkTown, prepare=api.prepare, build=api.build;
   api.prepare=async(timeout,progress)=>{
    // FreeWalk opportunistically prefetches without a progress callback.
    if(!progress)return prepare?.(timeout);
    api.prepare=prepare;
    await prepare?.(timeout,progress);
    progress(1); window.loaderQA={release:null};
    await new Promise(resolve=>{window.loaderQA.release=resolve;});
   };
   api.build=(...args)=>{
    api.build=build;
    const town=build(...args), ready=town.ready;
    town.ready=async(progress,valid)=>{
     const ok=await ready?.(progress,valid);
     // The real GPU warmup reported .4…1 through its own callback.
     window.loaderQA.warmup=typeof ready==='function';return ok;
    };
    return town;
   };
  });
  try{if(!await p.locator('.first-menu [data-adventure-action=continue]').count())await p.locator('.first-menu [data-entry=adventure]').tap({timeout:35000});}
  catch(error){console.error(await p.evaluate(()=>({dialogs:[...document.querySelectorAll('dialog')].map(x=>[x.className,x.open]), menu:!!window.GameMainMenu,modes:!!window.GameModes,boot:document.documentElement.dataset.boot,store:ringfighterGame.store.current()?.name})));throw error;}
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:80000});
  console.log('Entered Adventure via mobile launch UI');
  await p.waitForFunction(()=>window.loaderQA?.release&&document.querySelector('.fw-town-progress')?.value===30,null,{timeout:120000});
  assert.equal(await p.locator('.fw-town-glove').count(),2);
  assert.equal(await p.locator('.fw-town-cord').count(),1);
  console.log('Actual loader paused at 30 percent');
  for(const [l,title] of [['en','Building the town…'],['he','בונים את העיר…'],['ru','Строим город…'],['en','Building the town…']]){
   await p.evaluate(l=>app.setLanguage(l),l);
   assert.equal(await p.locator('.fw-notice-title').textContent(),title);
   assert.equal(await p.locator('.fw-town-progress').getAttribute('aria-label'),title);
   assert.equal(await p.locator('.fw-town-percent').textContent(),'30%');
  }
  const frames=await p.locator('.fw-town-spin').evaluate((el,reduced)=>{
   const [anim]=el.getAnimations();
   if(reduced)return {count:el.getAnimations().length,transform:getComputedStyle(el).transform};
   anim.pause();
   const n=anim.effect.getTiming().duration, keys=anim.effect.getKeyframes().map(k=>k.transform);
   const transforms=[0,.25,.5,.75].map(q=>{anim.currentTime=q*n;return new DOMMatrix(getComputedStyle(el).transform);});
   anim.currentTime=0;
   return {keys,n,yaw:transforms.map(m=>m.m13),vertical:transforms.map(m=>[m.m12,m.m22,m.m32])};
  }, reduced);
  if(reduced){assert.equal(frames.count,0);assert.notEqual(frames.transform,'none');}
  else{
   assert.deepEqual(frames.keys,['rotateY(-18deg)','rotateY(342deg)']);
   assert.ok(frames.yaw.some(y=>y>.80)&&frames.yaw.some(y=>y<-.80));
   assert.deepEqual(frames.vertical,Array(4).fill([0,1,0]),'no rotation on either horizontal axis');
  }
  if(out){
   fs.mkdirSync(out,{recursive:true});
   const save=name=>p.screenshot({path:path.join(out,name+'.png')});
   await save(reduced?'reduced':'front');
   if(!reduced){
    for(const [t,name] of [[1000,'profile'],[1700,'back'],[2450,'opposite-profile']]){
     await p.locator('.fw-town-spin').evaluate((el,t)=>{el.getAnimations()[0].currentTime=t;},t);
     await save(name);
    }
   }
  }
  if(!reduced){
   await p.emulateMedia({reducedMotion:'reduce'});
   await p.waitForFunction(()=>{
    const rotor=document.querySelector('.fw-town-spin');
    // Emulation propagates on the next rendering update. Read the resolved
    // style first to drop a paused inspection animation from getAnimations.
    return matchMedia('(prefers-reduced-motion: reduce)').matches &&
      getComputedStyle(rotor).animationName==='none' && !rotor.getAnimations().length;
   },null,{timeout:10000});
   assert.ok(await p.locator('.fw-town-glove').first().isVisible(),'the stationary gloves stay visible');
   if(out)await p.screenshot({path:path.join(out,'reduced.png')});
   await p.emulateMedia({reducedMotion:'no-preference'});
  }
  await p.evaluate(()=>window.loaderQA.release());
  await p.waitForFunction(()=>window.loaderQA.warmup&&FreeWalk.qa.town&&!FreeWalk.snapshot().busy,null,{timeout:240000});
  assert.ok(!(await p.locator('.fw-notice').isVisible()),'loader is dismissed when the actual town is ready');
  await p.evaluate(()=>app.engine.renderer.domElement.dispatchEvent(new Event('webglcontextlost',{cancelable:true})));
  assert.equal(await p.locator('.fw-notice').getAttribute('data-phase'),'lost');
  assert.ok(!(await p.locator('.fw-town-loader').isVisible()),'context loss is a message, not progress');
  await p.evaluate(()=>app.engine.renderer.domElement.dispatchEvent(new Event('webglcontextrestored')));
  assert.ok(!(await p.locator('.fw-notice').isVisible()),'the existing renderer recovery hides the notice');
  assert.deepEqual(errors,[]);
  console.log('PASS native town loader',JSON.stringify({frames,reduced,locale:['en','he','ru'],view:[393,852]}));
 }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
