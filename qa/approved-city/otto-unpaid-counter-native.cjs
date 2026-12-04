'use strict';
// Real title menu, street arrival and counter. Only the first film startup result is injected.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const {CareerStore}=require('../../career-progress.js'),A=require('../../adventure-progress.js'),C=require('../../adventure/free-walk/free-walk-core.js');
(async()=>{
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:402,height:874},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await store.withWrite(()=>store.create('Disposable Otto unpaid fallback'));
  for(const step of [...A.dreamSteps.slice(0,3),'clean_gym',...A.dreamSteps.slice(3,A.dreamSteps.indexOf('buy_heavy_bag'))]){
   const m=A.missions.find(v=>v.id===step);
   const a=A.storyEvents.includes(step)?{type:'adventure',adventure:'story',step,outcome:step==='first_brick'?'lost':step==='market_robber'?'won':undefined}
    :{type:'adventure',adventure:'mission',missionId:step,measured:{[m.metric]:m.thresholds[0]}};
   const res=await store.actionAsync(a);assert.ok(res.ok,step+': '+res.error);
  }
  const id=store.current().id,pos={x:181.19849,z:-53.05869,ry:Math.PI,t:Date.now()};
  data.set(C.saveKey(id),JSON.stringify(pos));data.set(C.walkKey(id),JSON.stringify({step:'buy_heavy_bag',phase:'walk',open:true,...pos}));
  await page.addInitScript(data=>{for(const [k,v] of data)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);localStorage.setItem('shadowbox-language','en');},[...data]);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:120000});
  const wait=fn=>page.waitForFunction(fn,null,{timeout:120000,polling:100});
  await wait(()=>app?.engine?.coach?.anatomy&&window.FreeWalkTown&&ringfighterGame?.store?.current());
  await page.evaluate(()=>{
   const q=window.ottoFirst={reported:0,map:0,nextFilm:false};
   const render=AdventureUI.render,play=DreamScenes.play;
   AdventureUI.render=(...args)=>{if(q.reported)q.map++;return render(...args);};
   DreamScenes.play=(id,opts)=>{
    if(id==='dream_otto_shop'&&!q.reported){q.reported++;setTimeout(()=>opts.onDone({id,skipped:true,error:'test: film startup failure before purchase'}),0);return false;}
    if(id==='dream_new_bag')q.nextFilm=true;
    return play(id,opts);
   };
  });
  const read=()=>page.evaluate(()=>{const s=ringfighterGame.store,g=s.game(),id=s.current().id;
   return {q:{...ottoFirst},record:JSON.parse(localStorage.getItem(FreeWalkCore.walkKey(id))||'null'),id,
    pay:g.ledger.filter(t=>t.gearId==='heavy_bag'),coins:s.wallet().coins,mission:g.adventure.missions.bag_drill??null,
    kit:GameDomain.ownsGear(g,'heavy_bag'),loc:FreeWalk.snapshot()?.s,destination:FreeWalk.snapshot()?.destination};
  });
  const before=await read();assert.equal(before.kit,false);
  await page.locator('.first-menu [data-entry=adventure]').tap();
  await page.locator('.first-menu [data-adventure-action=continue]').tap();
  const counter=page.locator('dialog.sf-otto-counter[open]');
  const buy=counter.locator('#sfBeat .sf-beat-main').filter({hasText:/buy/i});
  await buy.waitFor({state:'visible',timeout:180000}).catch(async error=>{console.error('Otto counter diagnostic',await read());throw error;});
  const at=await read();
  assert.deepEqual(at.q,{reported:1,map:0,nextFilm:false});
  assert.equal(at.id,before.id);assert.equal(at.kit,false);assert.equal(at.coins,before.coins);assert.deepEqual(at.pay,before.pay);
  await buy.tap();
  await wait(()=>FreeWalk.snapshot()?.carry==='heavybag'&&FreeWalk.snapshot()?.destination==='bruno'&&!FreeWalk.snapshot()?.busy&&!!FreeWalk.qa.town).catch(async error=>{console.error('Otto walk diagnostic',await read());throw error;});
  assert.equal(await counter.count(),0,'counter no longer overlays the new city walk');
  const after=await read();assert.deepEqual(after.q,at.q);
  assert.equal(after.id,before.id);assert.equal(after.kit,true);assert.equal(after.pay.length,1);assert.equal(after.mission,null);
  const {price,free}=await page.evaluate(()=>({price:GameDomain.gear.find(item=>item.id==='heavy_bag').price,free:GameDomain.freeMode()}));
  assert.equal(after.coins,before.coins-(free?0:price));
  assert.equal(after.pay[0].type,free?'grant':'spend');
  assert.equal(after.pay[0].coins,free?0:-price);
  assert.equal(after.record?.step,'bag_drill');assert.equal(after.record?.phase,'walk');
  assert.deepEqual(errors,[]);
  console.log('Verified Otto arrival, unpaid film failure, actual Buy, one valid gear acquisition and the real carried route to Bruno.');
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error?.stack||error);process.exitCode=1;});
