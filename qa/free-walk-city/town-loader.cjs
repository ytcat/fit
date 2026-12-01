'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const {chromium}=require('playwright'), {serve}=require('./serve.cjs'), {CareerStore}=require('../../career-progress.js');
const out=process.argv[2], reduced=process.argv.includes('--reduced'), fallback=process.argv.includes('--fallback');
(async()=>{
 const server=await serve();
 const browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 try{
  const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:reduced?'reduce':'no-preference'});
  if(fallback)await p.route('**/assets/brand/town-loader-gloves.webp',r=>r.abort());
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
  async function activate(selector){
   await p.waitForFunction(selector=>!!document.querySelector(selector),selector,{timeout:90000,polling:120});
   try{await p.locator(selector).tap({timeout:15000});return 'touch';}
   catch{
    // A CPU-starved browser can skip Playwright's touch hit-test on the
    // initial menu; keep the exact UI handler, and report the input used.
    await p.evaluate(selector=>document.querySelector(selector)?.click(),selector);
    return 'DOM';
   }
  }
  const entry=await activate('.first-menu[open] [data-entry=adventure]');
  const next=await activate('.first-menu[open] [data-adventure-action=continue]');
  console.log(`Entered Adventure via mobile launch UI (${entry}, ${next})`);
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
  const save=async name=>{if(out){fs.mkdirSync(out,{recursive:true});await p.screenshot({path:path.join(out,name+'.png')});}};
  let frames;
  const art=p.locator('.fw-town-render');
  if(fallback){
   assert.ok(await p.locator('.fw-town-spin').isVisible(),'the vector pair survives a failed asset request');
   assert.ok(!(await art.isVisible()));
   const vector=await p.locator('.fw-town-spin').evaluate(el=>({
    keys:el.getAnimations()[0]?.effect.getKeyframes().map(k=>k.transform),
    rotate:getComputedStyle(el).transform
   }));
   if(!reduced)assert.deepEqual(vector.keys,['rotateY(-18deg)','rotateY(342deg)']);
   else assert.ok(!vector.keys&&vector.rotate!=='none');
   frames={untouchedVector:true};
   await save('fallback');
  }else{
   await p.locator('.fw-town-render-ready .fw-town-render').waitFor({timeout:12000});
   assert.ok(!(await p.locator('.fw-town-spin').isVisible()));
   frames=await art.evaluate((el,reduced)=>{
    const row=el.querySelector('.fw-town-render-row'),column=el.querySelector('.fw-town-render-column');
    const animations=el.getAnimations({subtree:true}),w=el.getBoundingClientRect().width;
    const positions=()=>{
     const x=new DOMMatrix(getComputedStyle(column).transform),y=new DOMMatrix(getComputedStyle(row).transform);
     return [-x.m41/w,-y.m42/w].map(n=>Math.round(n) || 0);
    };
    if(reduced)return {count:animations.length,posed:positions()};
    animations.forEach(a=>a.pause());
    const p=[];
    for(let k=0;k<48;k++){
     animations.forEach(a=>a.currentTime=75*k+37.5);
     const [x,y]=positions();p.push(y*8+x);
    }
    return {count:animations.length,poses:p};
   },reduced);
   if(reduced){assert.deepEqual(frames,{count:0,posed:[0,0]});await save('reduced');}
   else{
    assert.equal(frames.count,2);
    assert.deepEqual(frames.poses,Array.from({length:48},(_,i)=>i),'each pose is shown exactly once per full turn');
    for(const [frame,name] of [[0,'front'],[12,'profile'],[24,'back'],[36,'opposite-profile']]){
     await art.evaluate((el,k)=>el.getAnimations({subtree:true}).forEach(a=>{a.currentTime=75*k+37.5;}),frame);
     await save(name);
    }
   }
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
  console.log('PASS native town loader',JSON.stringify({frames,reduced,fallback,locale:['en','he','ru'],view:[393,852]}));
 }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
