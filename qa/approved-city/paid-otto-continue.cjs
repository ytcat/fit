'use strict';
// Isolate the post-purchase saved Continue from the shop cinematic itself.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const {CareerStore}=require('../../career-progress.js'),A=require('../../adventure-progress.js'),C=require('../../adventure/free-walk/free-walk-core.js');
(async()=>{
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const persistent=process.argv.includes('--persistent');
  const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const data=new Map(), s=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await s.withWrite(()=>s.create('Guest'));
  for(const step of ['dream_arrival','dream_gym_talk','first_brick','clean_gym','night_shadow','night_bag','dream_apology','market_robber','buy_heavy_bag']){
   const m=A.missions.find(x=>x.id===step), req=step==='clean_gym'?{adventure:'gym-delivery',pairs:12,play:1}:m?{adventure:'mission',missionId:step,measured:{[m.metric]:m.thresholds[0]}}:{adventure:'story',step,...(step==='first_brick'?{outcome:'lost'}:step==='market_robber'?{outcome:'won'}:{})};
   const r=await s.actionAsync({type:'adventure',...req});assert.ok(r.ok,step+': '+r.error);
  }
  const id=s.current().id,x=158.93,z=-113.87,ry=Math.PI;
  data.set('gotr.adv.intro.'+id,'1');
  data.set(C.saveKey(id),JSON.stringify({x,z,ry,t:Date.now()}));
  data.set(C.walkKey(id),JSON.stringify({step:'bag_drill',phase:'walk',open:true,x,z,ry,t:Date.now()}));
  await p.addInitScript(data=>{for(const [k,v] of data)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);},[...data]);
  await p.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded',timeout:120000});
  const wait=(fn,arg=null)=>p.waitForFunction(fn,arg,{timeout:180000,polling:150});
  await wait(()=>window.app?.engine?.coach?.anatomy&&window.FreeWalkTown&&window.ringfighterGame?.store?.current());
  const save=()=>p.evaluate(()=>{
   const store=ringfighterGame.store,g=store.game();
   return {id:store.current().id,coins:store.wallet().coins,gear:g.ledger.filter(t=>t.gearId==='heavy_bag'),story:g.adventure.story,result:g.adventure.missions.bag_drill??null,plan:FreeWalk.storyPlan().step};
  });
  const before=await save();assert.equal(before.id,id);assert.equal(before.gear.length,1);assert.equal(before.plan,'bag_drill');
  await p.evaluate(limit=>{
   const build=FreeWalkTown.build, render=AdventureUI.render, r=app.engine.renderer;
   r.render=()=>{};r.compile=()=>{}; // Keep real app setup/UI, but avoid a software-GPU road scene in this recovery test.
   const q=window.paidQA={attempts:0,maps:0,homeAgain:false};
   FreeWalkTown.build=(...a)=>{
    if(++q.attempts<=limit)throw new Error('QA: transient city startup failure');
    const town=build(...a);town.ready=async()=>true;return town;
   };
   AdventureUI.render=ctx=>{q.maps++;return render(ctx);};
   const seen=new MutationObserver(()=>{if(q.attempts&&document.querySelector('.first-menu[open]'))q.homeAgain=true;});
   seen.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
  },persistent?2:1);
  await p.locator('.first-menu [data-entry=adventure]').tap();
  await p.locator('.first-menu [data-adventure-action=continue]').tap();
  const ready=()=>!!window.FreeWalk?.qa?.town&&!FreeWalk.snapshot()?.busy;
  await wait(()=>paidQA.maps||!!document.querySelector('dialog.otto-walk-recovery[open]')||!!FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy);
  assert.equal(await p.evaluate(()=>paidQA.maps),0,'a paid Continue failure does not open the Adventure overview');
  assert.deepEqual(await save(),before,'same save, receipt, wallet and uncompleted bag drill before/after failure');
  if(persistent){
   const dlg=p.locator('dialog.otto-walk-recovery[open]');
   assert.match(await dlg.textContent(),/bag and progress are still saved/);
   assert.equal(await p.evaluate(()=>paidQA.attempts),2,'bounded automatic retry only');
   const record=await p.evaluate(()=>JSON.parse(localStorage.getItem(FreeWalkCore.walkKey(ringfighterGame.store.current().id))));
   assert.equal(record.phase,'walk');assert.equal(record.open,true);
   await dlg.getByRole('button',{name:'Retry',exact:true}).tap();
  }
  await wait(ready);
  assert.deepEqual(await p.evaluate(()=>({maps:paidQA.maps,home:paidQA.homeAgain,attempts:paidQA.attempts,walk:FreeWalk.snapshot().walk,carry:FreeWalk.snapshot().carry,goal:FreeWalk.snapshot().destination,location:[FreeWalk.snapshot().s.x,FreeWalk.snapshot().s.z]})),{maps:0,home:false,attempts:persistent?3:2,walk:'bag_drill',carry:'heavybag',goal:'bruno',location:[x,z]});
  const r=await p.locator('.fw-pad .fw-stick').boundingBox(),wire=await p.context().newCDPSession(p);
  const f={id:1,x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};
  const touch=(type,touchPoints)=>wire.send('Input.dispatchTouchEvent',{type,touchPoints});
  await touch('touchStart',[f]);try{
   // Face away from the destination so this test cannot complete the walk.
   await touch('touchMove',[{...f,y:f.y+35}]);await wait(({x,z})=>{const a=FreeWalk.snapshot();return a&&Math.hypot(a.s.x-x,a.s.z-z)>.3;},{x,z});
  }finally{await touch('touchEnd',[]);}
  assert.deepEqual(await save(),before);assert.deepEqual(errors,[]);
  console.log('PASS paid Guest receipt preserved, genuine Retry/Continue advances motion without Map/Home or awarding arrival',persistent?'persistent/manual':'transient/automatic');
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
