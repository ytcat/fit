'use strict';
// Fault test: an actual purchase inside Otto's scene, then city setup fails.
// Seeking and disabling render deliberately save CI time; this is not a
// natural film timing, GPU or physical Safari test.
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
  await page.evaluate(()=>{
   const r=app.engine.renderer; r.render=()=>{};r.compile=()=>{};
   const q=window.ottoFault={attempts:0,map:0,home:false,prematureFilm:false};
   const build=FreeWalkTown.build,render=AdventureUI.render,play=DreamScenes.play;
   FreeWalkTown.build=(...a)=>{
    if(GameDomain.ownsGear(ringfighterGame.store.game(),'heavy_bag')&&++q.attempts<=2)throw new Error('QA: city startup unavailable immediately after purchase');
    const town=build(...a);town.ready=async()=>true;return town;
   };
   AdventureUI.render=(...a)=>{if(q.attempts)q.map++;return render(...a);};
   DreamScenes.play=(id,...a)=>{if(id==='dream_new_bag')q.prematureFilm=true;return play(id,...a);};
   new MutationObserver(()=>{if(q.attempts&&document.querySelector('.first-menu[open]'))q.home=true;})
    .observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
  });
  const read=()=>page.evaluate(()=>{const s=ringfighterGame.store,g=s.game(),id=s.current().id;
   return {q:ottoFault,record:JSON.parse(localStorage.getItem(FreeWalkCore.walkKey(id))||'null'),
    id,pay:g.ledger.filter(t=>t.gearId==='heavy_bag'),coins:s.wallet().coins,mission:g.adventure.missions.bag_drill??null,
    location:FreeWalk.snapshot()?.s,destination:FreeWalk.snapshot()?.destination};
  });
  await page.locator('.first-menu [data-entry=adventure]').tap();
  await page.locator('.first-menu [data-adventure-action=continue]').tap();
  await wait(()=>DreamScenes.playing==='dream_otto_shop'&&DreamScenes.debug?.phase==='play');
  await page.evaluate(()=>DreamScenes.seek(DreamCore.variant('dream_otto_shop').buy.t-.05));
  await page.locator('dialog.dream-scene[open] .dream-buy').tap();
  await wait(()=>DreamScenes.debug?.bought===true);
  const bought=await read();assert.equal(bought.id,id);assert.equal(bought.pay.length,1);
  await page.evaluate(()=>DreamScenes.seek(DreamCore.variant('dream_otto_shop').duration-.15));
  await wait(()=>document.querySelector('dialog.otto-walk-recovery[open]')||ottoFault.prematureFilm||ottoFault.map||ottoFault.home);
  const stalled=await read();
  assert.deepEqual(stalled.q,{attempts:2,map:0,home:false,prematureFilm:false});
  assert.ok(stalled.record?.step!=='bag_drill'||stalled.record?.phase!=='arrived','must not record arrival at Bruno');assert.equal(stalled.mission,null);assert.deepEqual(stalled.pay,bought.pay);assert.equal(stalled.coins,bought.coins);
  await page.locator('dialog.otto-walk-recovery[open]').getByRole('button',{name:'Retry',exact:true}).tap();
  await wait(()=>FreeWalk.snapshot()?.carry==='heavybag'&&FreeWalk.snapshot()?.destination==='bruno'&&!FreeWalk.snapshot()?.busy);
  const retry=await read();
  assert.deepEqual(retry.q,{attempts:3,map:0,home:false,prematureFilm:false});
  assert.equal(retry.record?.phase,'walk');assert.equal(retry.record?.open,true);
  assert.equal(retry.mission,null);assert.deepEqual(retry.pay,bought.pay);assert.equal(retry.coins,bought.coins);
  const distance=await page.evaluate(()=>{const a=FreeWalk.snapshot().s,b=FreeWalk.qa.town.targets.otto;return Math.hypot(a.x-b.x,a.z-b.z);});
  assert.ok(distance<=4.05,'fresh purchase starts at the real Otto storefront');
  assert.deepEqual(errors,[]);console.log('PASS fresh Otto purchase, failed city startup, and bounded Retry at Otto without losing coins, bag or required walk');
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
