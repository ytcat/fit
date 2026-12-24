'use strict';
// Actual phone-size Home > Adventure > Continue at the saved Otto counter,
// trusted Buy touch and real delayed origin-wide career lock. Seeded prerequisite
// results use CareerStore domain actions; never fabricate purchase or post-buy walk.
// Optional "fail" injects one actual primary storage write failure, then retries.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),{chromium}=require('playwright');
const ROOT=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline',fail=process.argv[4]==='fail', priced=process.env.GOTR_PRICED==='1';
const {serve}=require(path.join(ROOT,'qa/free-walk-city/serve.cjs'));
const {CareerStore}=require(path.join(ROOT,'career-progress.js')),A=require(path.join(ROOT,'adventure-progress.js')),C=require(path.join(ROOT,'adventure/free-walk/free-walk-core.js'));
(async()=>{
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio']});
  const page=await browser.newPage({viewport:{width:393,height:852},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await store.withWrite(()=>store.create('Disposable Otto pending QA'));
  for(const step of [...A.dreamSteps.slice(0,3),'clean_gym',...A.dreamSteps.slice(3,A.dreamSteps.indexOf('buy_heavy_bag'))]){
   const m=A.missions.find(v=>v.id===step);
   const a=A.storyEvents.includes(step)?{type:'adventure',adventure:'story',step,outcome:step==='first_brick'?'lost':step==='market_robber'?'won':undefined}
    :{type:'adventure',adventure:'mission',missionId:step,measured:{[m.metric]:step==='clean_gym'?m.thresholds[2]:m.thresholds[0]}};
   const res=await store.actionAsync(a);assert.ok(res.ok,step+': '+res.error);
   if(step==='clean_gym'){const wage=await store.actionAsync({type:'job',jobId:'clean_gym',stars:3});assert.ok(wage.ok,wage.error);}
  }
  const id=store.current().id,coins=store.wallet().coins,price=90;
  assert.ok(coins>=price);assert.equal(coins,105);
  // Exact authored storefront coordinate, as used by the repository's
  // qa/approved-city/otto-unpaid-counter-native.cjs fixture. This profile
  // has completed the preceding story results and already reached Otto.
  const pos={x:181.19849,z:-53.05869,ry:Math.PI,t:Date.now()};
  data.set(C.saveKey(id),JSON.stringify(pos));
  data.set(C.walkKey(id),JSON.stringify({step:'buy_heavy_bag',phase:'arrived',open:false,...pos}));
  data.set('gotr.adv.intro.'+id,'1');data.set('shadowbox-language','en');
  await page.addInitScript(items=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});for(const [k,v] of items)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);},[...data]);
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message)});
  // Optional controlled release-channel flag; actual shipped gameplay remains unchanged.
  if(priced)await page.route('**/version.js?*',route=>route.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(ROOT,'version.js'),'utf8').replace("channel:'dev'","channel:'live'")}));
  await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:120000});
  const wait=(fn,arg=null)=>page.waitForFunction(fn,arg,{timeout:180000,polling:100});
  await wait(()=>window.app?.engine?.renderer&&window.FreeWalkTown&&window.FreeWalk&&window.StoryFlow&&window.ringfighterGame?.store?.current());
  const read=()=>page.evaluate(()=>{
   const s=ringfighterGame.store,g=s.game(),id=s.current().id,d=document.querySelector('dialog.sf-otto-counter[open]'),f=FreeWalk.snapshot();
   return {v:APP_VERSION.number,id,current:StoryFlow.state(g,1).current?.id,
    record:JSON.parse(localStorage.getItem(FreeWalkCore.walkKey(id))||'null'),
    pay:g.ledger.filter(t=>t.gearId==='heavy_bag'),coins:s.wallet().coins,
    bagDone:StoryFlow.doneOf(g,StoryFlow.find('bag_drill')),purchaseDone:StoryFlow.doneOf(g,StoryFlow.find('buy_heavy_bag')),
    kit:GameDomain.ownsGear(g,'heavy_bag'),city:!!f,carry:f?.carry,destination:f?.destination,map:f?.mapOpen,
    counter:!!d,disabled:d?[...d.querySelectorAll('#sfBeat button')].map(b=>b.disabled):[],busy:d?.querySelector('#sfBeat')?.getAttribute('aria-busy')??null,
    film:StoryScenes.playing??null,stats:window.qaOtto?{maps:qaOtto.maps,bagFilms:qaOtto.bagFilms,failures:qaOtto.failures}:null};
  });
  // Instrument only transition counts and standard input-only rendering
  // option (not the route, DOM, state, lock, or purchase). No film bypass.
  await page.evaluate(inputOnly=>{
   const q=window.qaOtto={maps:0,bagFilms:0,failures:0};
   const render=AdventureUI.render;AdventureUI.render=function(...a){q.maps++;return render.apply(this,a);};
   const play=DreamScenes.play;DreamScenes.play=function(id,...a){if(id==='dream_new_bag')q.bagFilms++;return play.call(this,id,...a);};
   if(inputOnly){app.engine.renderer.render=()=>{};app.engine.renderer.compile=()=>{};const build=FreeWalkTown.build;FreeWalkTown.build=function(...a){const t=build.apply(this,a);t.ready=async()=>true;return t;};}
  },!!process.env.GOTR_FAIR_INPUT_ONLY);
  await page.locator('.first-menu [data-entry=adventure]').tap({timeout:70000});
  await page.locator('.first-menu [data-adventure-action=continue]').tap({timeout:70000});
  const counter=page.locator('dialog.sf-otto-counter[open]'),buy=counter.locator('#sfBeat .sf-beat-main').filter({hasText:/buy/i});
  await buy.waitFor({state:'visible',timeout:180000}).catch(async e=>{console.error('COUNTER BOOT',await read());throw e;});
  const at=await read();console.log('ACTUAL OTTO COUNTER',JSON.stringify(at));
  assert.equal(await page.evaluate(()=>GameDomain.freeMode()),!priced);
  assert.equal(at.v,fs.readFileSync(path.join(ROOT,'version.js'),'utf8').match(/number:'([^']+)'/)[1]);
  assert.equal(at.id,id);assert.equal(at.current,'buy_heavy_bag');assert.equal(at.record.phase,'arrived');
  assert.equal(at.kit,false);assert.equal(at.purchaseDone,false);assert.equal(at.coins,coins);assert.deepEqual(at.pay,[]);
  assert.equal(at.counter,true);assert.ok(at.disabled.length>=2&&at.disabled.every(v=>!v));assert.equal(at.city,false);
  assert.equal(at.stats.maps,0);assert.equal(at.stats.bagFilms,0);
  // Hold real Web Locks write queue across native tap. No mocked actionAsync.
  await page.evaluate(()=>new Promise(ready=>navigator.locks.request('ringfighter-career-v1:atomic',()=>new Promise(release=>{window.releaseOttoWrite=release;ready();}))));
  if(fail)await page.evaluate(key=>{
   const set=Storage.prototype.setItem;
   Storage.prototype.setItem=function(k,v){
    // Only interrupt the first primary career save with the real heavy bag receipt.
    if(k===key&&typeof v==='string'&&v.includes('"gearId":"heavy_bag"')&&!qaOtto.failures){qaOtto.failures++;throw new DOMException('Controlled unavailable storage','QuotaExceededError');}
    return set.call(this,k,v);
   };
  },store.key);
  await buy.tap({timeout:70000});
  await wait(async()=>{const q=await navigator.locks.query();return q.held.some(k=>k.name==='ringfighter-career-v1:atomic')&&q.pending.some(k=>k.name==='ringfighter-career-v1:atomic');});
  const pending=await read();console.log('REAL PURCHASE WRITE PENDING',JSON.stringify(pending));
  assert.equal(pending.id,id);assert.equal(pending.current,'buy_heavy_bag');assert.equal(pending.coins,coins);
  assert.deepEqual(pending.pay,[]);assert.equal(pending.purchaseDone,false);assert.equal(pending.kit,false);
  assert.deepEqual(pending.record,at.record);assert.equal(pending.city,false);assert.equal(pending.stats.maps,0);
  if(baseline){assert.equal(pending.counter,false,'baseline dismisses the modal before the paid write completes');}
  else{assert.equal(pending.counter,true);assert.ok(pending.disabled.length>=2&&pending.disabled.every(Boolean));assert.equal(pending.busy,'true');}
  // Keep the queue held for a second observation. There is still no debit.
  await page.waitForTimeout(600);
  const held=await read();assert.deepEqual(held,pending);
  await page.evaluate(()=>releaseOttoWrite());
  if(fail){
   await wait(()=>qaOtto.failures===1&&document.querySelector('dialog.sf-otto-counter[open] #sfBeat .sf-beat-main:not(:disabled)'));
   const failed=await read();console.log('REAL FAILED STORAGE WRITE, RETRY',JSON.stringify(failed));
   assert.equal(failed.counter,true);assert.ok(failed.disabled.every(v=>!v));assert.equal(failed.busy,null);
   assert.equal(failed.coins,coins);assert.equal(failed.current,'buy_heavy_bag');assert.deepEqual(failed.pay,[]);assert.equal(failed.kit,false);
   assert.deepEqual(failed.record,at.record);assert.equal(failed.city,false);assert.equal(failed.stats.maps,0);
   await buy.tap({timeout:70000});
  }
  await wait(()=>FreeWalk.snapshot()?.carry==='heavybag'&&FreeWalk.snapshot()?.destination==='bruno'&&!FreeWalk.snapshot()?.busy&&!!FreeWalk.qa.town).catch(async e=>{console.error('PAID BAG ROUTE',await read());throw e;});
  const after=await read();console.log('REAL BAG WALK AFTER PAYMENT',JSON.stringify(after));
  assert.equal(after.id,id);assert.equal(after.current,'bag_drill');assert.equal(after.kit,true);assert.equal(after.purchaseDone,true);assert.equal(after.bagDone,false);
  assert.equal(after.coins,priced?coins-price:coins);assert.equal(after.pay.length,1);assert.equal(after.pay[0].type,priced?'spend':'grant');assert.equal(after.pay[0].coins,priced?-price:0);if(!priced)assert.equal(after.pay[0].rule,'dev-free-v1');
  assert.equal(after.counter,false);assert.equal(after.record.step,'bag_drill');assert.equal(after.record.phase,'walk');assert.equal(after.record.open,true);
  assert.equal(after.map,false);assert.equal(after.stats.maps,0);assert.equal(after.stats.bagFilms,0);assert.equal(after.stats.failures,fail?1:0);
  const distance=await page.evaluate(()=>{const a=FreeWalk.snapshot().s,b=FreeWalk.qa.town.targets.otto;return Math.hypot(a.x-b.x,a.z-b.z);});
  assert.ok(distance<=4.05,'paid bag begins at the actual authored Otto door');assert.deepEqual(errors,[]);
  console.log(baseline?'REPRODUCED actual pre-commit counter dismissal; real bag walk after exact receipt':'PASS actual modal owns pending purchase; correct one receipt, actual bag walk after commit'+(fail?' and failed real storage save retry':''));
 }finally{await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e?.stack||e);process.exitCode=1;});

