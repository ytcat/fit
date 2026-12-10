'use strict';
// Actual native context loss during the Otto purchase and the player's reload route.
// Film time is sought and software rasterization suppressed; not physical Safari.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const {CareerStore}=require('../../career-progress.js'),A=require('../../adventure-progress.js'),C=require('../../adventure/free-walk/free-walk-core.js');
(async()=>{
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:402,height:874},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await store.withWrite(()=>store.create('Otto film recovery QA'));
  for(const step of [...A.dreamSteps.slice(0,3),'clean_gym',...A.dreamSteps.slice(3,A.dreamSteps.indexOf('buy_heavy_bag'))]){
   const m=A.missions.find(v=>v.id===step);
   const a=A.storyEvents.includes(step)?{type:'adventure',adventure:'story',step,outcome:step==='first_brick'?'lost':step==='market_robber'?'won':undefined}
    :{type:'adventure',adventure:'mission',missionId:step,measured:{[m.metric]:m.thresholds[0]}};
   const res=await store.actionAsync(a);assert.ok(res.ok,step+': '+res.error);
  }
  const id=store.current().id,pos={x:181.19849,z:-53.05869,ry:Math.PI,t:Date.now()};
  data.set(C.saveKey(id),JSON.stringify(pos));data.set(C.walkKey(id),JSON.stringify({step:'buy_heavy_bag',phase:'walk',open:true,...pos}));
  await page.addInitScript(data=>{for(const [k,v] of data)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);},[...data]);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded',timeout:120000});
  const wait=fn=>page.waitForFunction(fn,null,{timeout:90000,polling:100});
  await wait(()=>app?.engine?.coach?.anatomy&&window.FreeWalkTown&&ringfighterGame?.store?.current());
  const prepare=()=>page.evaluate(()=>{
   const r=app.engine.renderer;r.render=()=>{};r.compile=()=>{};
   const town=FreeWalkTown.build;
   FreeWalkTown.build=(...a)=>{const t=town(...a);t.ready=async()=>true;return t;};
  });
  const read=()=>page.evaluate(()=>{const s=ringfighterGame.store,g=s.game(),id=s.current().id;
   return {id,pay:g.ledger.filter(t=>t.gearId==='heavy_bag'),coins:s.wallet().coins,
    mission:g.adventure.missions.bag_drill??null,plan:FreeWalk.storyPlan().step,
    location:FreeWalk.snapshot()?.s,destination:FreeWalk.snapshot()?.destination};});
  const loss=()=>page.evaluate(()=>{
   const canvas=app.engine.renderer.domElement,gl=app.engine.renderer.getContext(),extension=gl.getExtension('WEBGL_lose_context');
   if(!extension)throw Error('Native WebGL loss extension required');
   window.qaLost=extension;
   canvas.addEventListener('webglcontextlost',()=>window.qaNativeLoss=(window.qaNativeLoss||0)+1,{once:true});
   extension.loseContext();
  });
  await prepare();
  await page.locator('.first-menu [data-entry=adventure]').tap();
  await page.locator('.first-menu [data-adventure-action=continue]').tap();
  await wait(()=>DreamScenes.playing==='dream_otto_shop'&&DreamScenes.debug?.phase==='play');
  await page.evaluate(()=>DreamScenes.seek(DreamCore.variant('dream_otto_shop').buy.t-.05));
  const d=page.locator('dialog.dream-scene[open]'),skip=d.locator('.dream-skip'),reload=d.locator('.dream-reload');
  const before=await read();assert.equal(before.pay.length,0);
  // First show that a real context return restores the original user flow.
  await loss();
  await wait(()=>document.querySelector('.dream-scene[data-graphics-lost]')&&window.qaNativeLoss===1);
  assert.equal(await skip.isDisabled(),true);
  if(process.argv.includes('--baseline')){
   assert.equal(await reload.count(),0);assert.deepEqual(await read(),before);
   console.log('REPRO: a real Otto film context loss disabled Skip and left no in-game reload action');
   return;
  }
  assert.equal(await d.locator('.dream-buy').isVisible(),false);
  assert.equal(await d.locator('.sf-dev-cinematic').isVisible(),false);
  assert.equal(await reload.isVisible(),true);assert.equal(await reload.isEnabled(),true);
  assert.equal(await reload.textContent(),'Reload game');
  assert.match(await d.evaluate(e=>getComputedStyle(e,'::before').backgroundImage),/logo-gloves\.svg\?v=2026111101/);
  const rect=await reload.boundingBox(); assert.ok(rect.height>=44&&rect.width>=96);
  if(process.env.GOTR_RECOVERY_SHOT)await page.screenshot({path:process.env.GOTR_RECOVERY_SHOT,timeout:15000});
  await page.waitForTimeout(140);
  await page.evaluate(()=>window.qaLost.restoreContext());
  await wait(()=>!document.querySelector('.dream-scene[data-graphics-lost]')&&DreamScenes.playing==='dream_otto_shop');
  assert.equal(await reload.isVisible(),false);assert.equal(await skip.isEnabled(),true);
  assert.deepEqual(await read(),before);
  // Do not hand a reload action to the player while a real async transaction is unsettled.
  await page.evaluate(()=>{
   const store=ringfighterGame.store,action=store.actionAsync.bind(store);
   store.actionAsync=(v,...a)=>{
    if(v?.step!=='buy_heavy_bag')return action(v,...a);
    store.actionAsync=action;return new Promise(resolve=>{window.qaCompletePurchase=()=>resolve(action(v,...a));});
   };
  });
  await page.evaluate(()=>DreamScenes.seek(DreamCore.variant('dream_otto_shop').buy.t-.05));
  await d.locator('.dream-buy').tap();
  await wait(()=>typeof window.qaCompletePurchase==='function');
  await loss();
  await wait(()=>document.querySelector('.dream-scene[data-graphics-lost]')&&window.qaNativeLoss===2);
  assert.equal(await reload.isDisabled(),true);assert.deepEqual(await read(),before);
  await page.evaluate(()=>window.qaCompletePurchase());
  await wait(()=>DreamScenes.debug?.bought===true);
  await wait(()=>!document.querySelector('.dream-reload').disabled);
  const bought=await read();assert.equal(bought.id,id);assert.equal(bought.pay.length,1);assert.equal(bought.plan,'bag_drill');assert.equal(bought.mission,null);
  await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded',timeout:120000}),reload.tap()]);
  await wait(()=>app?.engine?.coach?.anatomy&&window.FreeWalkTown&&ringfighterGame?.store?.current());
  await prepare();
  const after=await read();
  assert.equal(after.id,id);assert.equal(after.coins,bought.coins);assert.deepEqual(after.pay,bought.pay);
  assert.equal(after.plan,'bag_drill');assert.equal(after.mission,null);
  if(await page.locator('.first-menu[open]').isVisible()){
   await page.locator('.first-menu [data-entry=adventure]').tap();
   await page.locator('.first-menu [data-adventure-action=continue]').tap();
  }
  await wait(()=>FreeWalk.snapshot()?.carry==='heavybag'&&FreeWalk.snapshot()?.destination==='bruno'&&!FreeWalk.snapshot()?.busy);
  const continued=await read();assert.equal(continued.id,id);assert.equal(continued.coins,bought.coins);
  assert.deepEqual(continued.pay,bought.pay);assert.equal(continued.mission,null);
  assert.deepEqual(errors,[]);
  console.log('PASS native context return, purchase-protected Reload game, and same paid bag route to Bruno');
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
