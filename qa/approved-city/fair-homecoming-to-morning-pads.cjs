'use strict';
// Fair homecoming QA: disposable save, real touch arrival, and morning pads.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const {CareerStore}=require('../../career-progress.js'),A=require('../../adventure-progress.js'),C=require('../../adventure/free-walk/free-walk-core.js');
(async()=>{
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const reload=process.argv.includes('--reload'),saved=process.argv.includes('--saved-door');
  const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const data=new Map(), s=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await s.withWrite(()=>s.create('Disposable Fair homecoming'));
  for(const step of [...A.dreamSteps.slice(0,3),'clean_gym',...A.dreamSteps.slice(3,A.dreamSteps.indexOf('fair_back_gym'))]){
   const m=A.missions.find(x=>x.id===step), req=step==='clean_gym'?{adventure:'gym-delivery',pairs:12,play:1}:m?{adventure:'mission',missionId:step,measured:{[m.metric]:m.thresholds[0]}}:{adventure:'story',step,...(step==='first_brick'?{outcome:'lost'}:['market_robber','docks_fight'].includes(step)?{outcome:'won'}:{})};
   const r=await s.actionAsync({type:'adventure',...req});assert.ok(r.ok,step+': '+r.error);
  }
  const id=s.current().id,x=158.93,z=-113.87,ry=Math.PI;
  data.set('gotr.adv.intro.'+id,'1');
  data.set(C.saveKey(id),JSON.stringify({x,z,ry,t:Date.now()}));
  data.set(C.walkKey(id),JSON.stringify({step:'fair_back_gym',phase:saved?'arrived':'walk',open:!saved,x,z,ry,t:Date.now()}));
  await p.addInitScript(data=>{for(const [k,v] of data)if(localStorage.getItem(k)===null)localStorage.setItem(k,v); localStorage.setItem('shadowbox-language','en');},[...data]);
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:120000});
  const wait=(fn,arg=null)=>p.waitForFunction(fn,arg,{timeout:180000,polling:150});
  await wait(()=>window.app?.engine?.coach?.anatomy&&window.FreeWalkTown&&window.ringfighterGame?.store?.current());
  const save=()=>p.evaluate(()=>{
   const store=ringfighterGame.store,g=store.game();
   return {id:store.current().id,coins:store.wallet().coins,gear:g.ledger.filter(t=>t.gearId==='heavy_bag'),story:g.adventure.story,result:g.adventure.missions.morning_prep??null,plan:FreeWalk.storyPlan().step};
  });
  const before=await save();assert.equal(before.id,id);assert.equal(before.gear.length,1);assert.equal(before.plan,'fair_back_gym');
  const watch=()=>p.evaluate(()=>{
   const q=window.deliveryQA={maps:0,films:0,home:false};
   const render=AdventureUI.render,play=StoryScenes.play;
   AdventureUI.render=(...args)=>{q.maps++;return render(...args);};
   StoryScenes.play=(scene,...args)=>{
    if(scene==='dream_morning_rematch')q.films++;
    return play(scene,...args);
   };
   new MutationObserver(()=>{if(q.films&&document.querySelector('.first-menu[open]'))q.home=true;})
    .observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
  });
  const enter=async()=>{
   await p.locator('.first-menu [data-entry=adventure]').tap({timeout:30000});
   await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:30000});
  };
  if(process.env.GOTR_HOMECOMING_SOFTWARE==='1')await p.evaluate(()=>{
   const renderer=app.engine.renderer,draw=renderer.render.bind(renderer);
   renderer.render=(...a)=>{if(!FreeWalk.playing)return draw(...a);};
  });
  await watch();await enter();
  if(saved){
   await p.waitForFunction(()=>DreamScenes.playing==='dream_morning_rematch'||AdventureOldTown.run?.id==='morning_prep'||deliveryQA.maps||deliveryQA.home||(FreeWalk.playing&&!FreeWalk.snapshot()?.busy),null,{timeout:75000,polling:100});
   const entry=await p.evaluate(()=>({q:deliveryQA,film:DreamScenes.playing,game:StoryScenes.playing,city:FreeWalk.snapshot()?.story||null}));
   console.log('Continued with a saved gym arrival',entry);
   assert.equal(entry.city,null,'return from the Fair belongs in the gym, not the city');
   assert.equal(entry.film,'dream_morning_rematch');
  }else{
  await wait(()=>!!FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy);
  const at=await p.evaluate(()=>{
   const {s,carry,walk}=FreeWalk.snapshot(),target=FreeWalk.qa.town.targets.bruno;
   FreeWalk.qa.yaw=Math.atan2(s.x-target.x,s.z-target.z);
   return {carry,walk,d:Math.hypot(s.x-target.x,s.z-target.z)};
  });
  assert.deepEqual([at.carry,at.walk],[null,'fair_back_gym']);assert.ok(at.d>1&&at.d<9,JSON.stringify(at));
  console.log('Saved walk back is playable near the gym',at);
  const r=await p.locator('.fw-pad .fw-stick').boundingBox(),wire=await p.context().newCDPSession(p);
  const f={id:1,x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};
  const touch=(type,touchPoints)=>wire.send('Input.dispatchTouchEvent',{type,touchPoints});
  await touch('touchStart',[f]);
  try{
   await p.waitForSelector('.fw-pad.active',{timeout:10000});
   await touch('touchMove',[{...f,y:f.y-42}]);
   await p.waitForFunction(()=>DreamScenes.playing==='dream_morning_rematch'||deliveryQA.home||deliveryQA.maps>0,null,{timeout:45000,polling:150}).catch(async e=>{console.log('Approach state',await p.evaluate(()=>({city:FreeWalk.snapshot(),q:deliveryQA,errors:document.querySelector('dialog[open]')?.className})));throw e;});
  }finally{await touch('touchEnd',[]);}
  const arrived=await p.evaluate(()=>({q:deliveryQA,film:DreamScenes.playing,t:DreamScenes.debug?.t}));
  console.log('Gym door handoff:',arrived);
  assert.equal(arrived.film,'dream_morning_rematch');
  assert.deepEqual(arrived.q,{maps:0,films:1,drills:0,home:false});
  if(reload){
   await p.reload({waitUntil:'domcontentloaded',timeout:90000});
   await wait(()=>window.app?.engine?.coach?.anatomy&&window.ringfighterGame?.store?.current());
   await watch();
   await wait(()=>DreamScenes.playing==='dream_morning_rematch'||AdventureOldTown.run?.id==='morning_prep'||document.querySelector('.first-menu [data-entry=adventure]')?.getClientRects().length);
   if(!(await p.evaluate(()=>DreamScenes.playing==='dream_morning_rematch'||AdventureOldTown.run?.id==='morning_prep')))await enter();
   await p.waitForFunction(()=>DreamScenes.playing==='dream_morning_rematch'||AdventureOldTown.run?.id==='morning_prep'||deliveryQA.maps||deliveryQA.home||(FreeWalk.playing&&!FreeWalk.snapshot()?.busy),null,{timeout:60000,polling:150});
   console.log('Resumed after interrupting the film',await p.evaluate(()=>({q:deliveryQA,film:DreamScenes.playing,game:StoryScenes.playing,street:FreeWalk.snapshot()})));
   assert.ok(await p.evaluate(()=>DreamScenes.playing==='dream_morning_rematch'||AdventureOldTown.run?.id==='morning_prep'),'a save after the gym door should resume in the gym, not the street or map');
  }
  }
  if(await p.evaluate(()=>DreamScenes.playing==='dream_morning_rematch'))await p.locator('dialog.dream-scene[open] .dream-skip').tap({timeout:40000});
  await p.waitForFunction(()=>AdventureOldTown.run?.id==='morning_prep'&&app.engine.career.active?.mode==='pads',null,{timeout:90000,polling:150});
  const q=await p.evaluate(()=>({maps:deliveryQA.maps,home:deliveryQA.home,mode:app.engine.career.active?.mode,id:AdventureOldTown.run?.id,film:DreamScenes.playing}));
  assert.deepEqual(q,{maps:0,home:false,mode:'pads',id:'morning_prep',film:null});
  const after=await save();
  assert.deepEqual({id:after.id,coins:after.coins,gear:after.gear,result:after.result},{id:before.id,coins:before.coins,gear:before.gear,result:null});
  assert.equal(after.plan,'morning_prep');assert.equal(after.story.done.filter(x=>x==='fair_back_gym').length,1);assert.deepEqual(errors,[]);
  console.log('PASS native return from Fair to morning pads, same save and wallet',q);
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
