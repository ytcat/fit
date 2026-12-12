'use strict';
// Delivery QA: a disposable paid save, real touch arrival, and a playable drill.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const {CareerStore}=require('../../career-progress.js'),A=require('../../adventure-progress.js'),C=require('../../adventure/free-walk/free-walk-core.js');
(async()=>{
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const reload=process.argv.includes('--reload'),saved=process.argv.includes('--saved-door'),seen=process.argv.includes('--seen');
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
  data.set(C.walkKey(id),JSON.stringify({step:'bag_drill',phase:saved?'arrived':'walk',open:!saved,x,z,ry,t:Date.now()}));
  if(seen)data.set(s.current().scopedStory?'gotr-scene-'+id+':dream_new_bag':'gotr-scene-dream_new_bag','1');
  await p.addInitScript(data=>{for(const [k,v] of data)if(localStorage.getItem(k)===null)localStorage.setItem(k,v); localStorage.setItem('shadowbox-language','en');},[...data]);
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:120000});
  const wait=(fn,arg=null)=>p.waitForFunction(fn,arg,{timeout:180000,polling:150});
  await wait(()=>window.app?.engine?.coach?.anatomy&&window.FreeWalkTown&&window.ringfighterGame?.store?.current());
  const save=()=>p.evaluate(()=>{
   const store=ringfighterGame.store,g=store.game();
   return {id:store.current().id,coins:store.wallet().coins,gear:g.ledger.filter(t=>t.gearId==='heavy_bag'),story:g.adventure.story,result:g.adventure.missions.bag_drill??null,plan:FreeWalk.storyPlan().step};
  });
  const before=await save();assert.equal(before.id,id);assert.equal(before.gear.length,1);assert.equal(before.plan,'bag_drill');
  const watch=()=>p.evaluate(()=>{
   const q=window.deliveryQA={maps:0,films:0,drills:0,home:false};
   const render=AdventureUI.render,play=StoryScenes.play;
   AdventureUI.render=(...args)=>{q.maps++;return render(...args);};
   StoryScenes.play=(scene,...args)=>{
    if(scene==='dream_new_bag')q.films++;
    if(scene==='bag_duo')q.drills++;
    return play(scene,...args);
   };
   new MutationObserver(()=>{if(q.films&&document.querySelector('.first-menu[open]'))q.home=true;})
    .observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
  });
  const enter=async()=>{
   await p.locator('.first-menu [data-entry=adventure]').tap({timeout:30000});
   await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:30000});
  };
  if(process.env.GOTR_DELIVERY_SOFTWARE==='1')await p.evaluate(()=>{
   const renderer=app.engine.renderer,draw=renderer.render.bind(renderer);
   const ratio=renderer.getPixelRatio();let lastFilmDraw=-Infinity;
   renderer.render=(...a)=>{
    if(FreeWalk.playing)return;
    const film=DreamScenes.playing==='dream_new_bag';
    // Sample actual frames of the delivery film on the software runner.
    // Preserve the clock, controls, transition and camera; drawing every
    // cinematic frame can starve the real touch before the driver dispatches.
    if(film){
     const now=performance.now();if(now-lastFilmDraw<750)return;
     lastFilmDraw=now;if(renderer.getPixelRatio()!==.6)renderer.setPixelRatio(.6);
    }else if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
    return draw(...a);
   };
  });
  await watch();await enter();
  if(saved){
   await p.waitForFunction(()=>DreamScenes.playing==='dream_new_bag'||StoryScenes.playing==='bag_duo'||deliveryQA.maps||deliveryQA.home||(FreeWalk.playing&&!FreeWalk.snapshot()?.busy),null,{timeout:75000,polling:100});
   const entry=await p.evaluate(()=>({q:deliveryQA,film:DreamScenes.playing,game:StoryScenes.playing,city:FreeWalk.snapshot()?.story||null}));
   console.log('Continued with a saved gym arrival',entry);
   assert.equal(entry.city,null,'post-delivery Continue belongs in the gym, not the city');
   assert.equal(seen?entry.game:entry.film,seen?'bag_duo':'dream_new_bag');
  }else{
  await wait(()=>!!FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy);
  const at=await p.evaluate(()=>{
   const {s,carry,walk}=FreeWalk.snapshot(),target=FreeWalk.qa.town.targets.bruno;
   FreeWalk.qa.yaw=Math.atan2(s.x-target.x,s.z-target.z);
   return {carry,walk,d:Math.hypot(s.x-target.x,s.z-target.z)};
  });
  assert.deepEqual([at.carry,at.walk],['heavybag','bag_drill']);assert.ok(at.d>1&&at.d<9,JSON.stringify(at));
  console.log('Saved delivery is playable near the gym',at);
  const r=await p.locator('.fw-pad .fw-stick').boundingBox(),wire=await p.context().newCDPSession(p);
  const f={id:1,x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};
  const touch=(type,touchPoints)=>wire.send('Input.dispatchTouchEvent',{type,touchPoints});
  await touch('touchStart',[f]);
  try{
   await p.waitForSelector('.fw-pad.active',{timeout:10000});
   await touch('touchMove',[{...f,y:f.y-42}]);
   await p.waitForFunction(()=>DreamScenes.playing==='dream_new_bag'||deliveryQA.home||deliveryQA.maps>0,null,{timeout:45000,polling:150}).catch(async e=>{console.log('Approach state',await p.evaluate(()=>({city:FreeWalk.snapshot(),q:deliveryQA,errors:document.querySelector('dialog[open]')?.className})));throw e;});
  }finally{await touch('touchEnd',[]);}
  const arrived=await p.evaluate(()=>({q:deliveryQA,film:DreamScenes.playing,t:DreamScenes.debug?.t}));
  console.log('Gym door handoff:',arrived);
  assert.equal(arrived.film,'dream_new_bag');
  assert.deepEqual(arrived.q,{maps:0,films:1,drills:0,home:false});
  if(reload){
   await p.reload({waitUntil:'domcontentloaded',timeout:90000});
   await wait(()=>window.app?.engine?.coach?.anatomy&&window.ringfighterGame?.store?.current());
   await watch();
   await wait(()=>DreamScenes.playing==='dream_new_bag'||StoryScenes.playing==='bag_duo'||document.querySelector('.first-menu [data-entry=adventure]')?.getClientRects().length);
   if(!(await p.evaluate(()=>DreamScenes.playing==='dream_new_bag'||StoryScenes.playing==='bag_duo')))await enter();
   await p.waitForFunction(()=>DreamScenes.playing==='dream_new_bag'||StoryScenes.playing==='bag_duo'||deliveryQA.maps||deliveryQA.home||(FreeWalk.playing&&!FreeWalk.snapshot()?.busy),null,{timeout:60000,polling:150});
   console.log('Resumed after interrupting the film',await p.evaluate(()=>({q:deliveryQA,film:DreamScenes.playing,game:StoryScenes.playing,street:FreeWalk.snapshot()})));
   assert.ok(await p.evaluate(()=>DreamScenes.playing==='dream_new_bag'||StoryScenes.playing==='bag_duo'),'a save after the gym door should resume in the gym, not the street or map');
  }
  }
  if(await p.evaluate(()=>DreamScenes.playing==='dream_new_bag'))await p.locator('dialog.dream-scene[open] .dream-skip').tap({timeout:40000});
  const drill=p.locator('dialog.story-scene[data-game="bag_duo"][open]');
  await drill.locator('button[data-punch="straight"]').waitFor({state:'visible',timeout:60000});
  const q=await p.evaluate(()=>({...deliveryQA,active:StoryScenes.playing,canvas:!!app.engine.renderer.domElement.closest('dialog.story-scene[open]')}));
  console.log('Playable drill:',q);
  assert.ok(q.drills===1||(reload&&q.drills===0),'only one drill starts');assert.equal(q.maps,0);assert.equal(q.home,false);assert.equal(q.active,'bag_duo');assert.equal(q.canvas,true);
  assert.deepEqual(await save(),before);assert.deepEqual(errors,[]);
  console.log('PASS native saved delivery → Bruno → one playable drill, same receipt and save',saved?(seen?'saved door (film seen)':'saved door (film unseen)'):reload?'reload during film':'skip');
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
