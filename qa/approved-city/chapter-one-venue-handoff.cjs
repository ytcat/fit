'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const {CareerStore}=require('../../career-progress.js'), A=require('../../adventure-progress.js');
const cases={docks_fight:{target:'docks_quay',film:'dream_docks'},advanced_training:{target:'bruno',film:'dream_advanced_training'}};
const step=process.argv[2], spec=cases[step];assert.ok(spec,'specify docks_fight or advanced_training');
(async()=>{
 const server=await serve();let browser;
 try {
  browser=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const p=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block'});
  const err=[];p.on('pageerror',e=>err.push(e.message));
  const tier=process.argv.includes('--high')?'high':'low';
  const legacy=process.argv.includes('--legacy');
  const data=new Map(), store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await store.withWrite(()=>store.create('Disposable Bruno frontage QA'));
  for(const id of [...A.dreamSteps.slice(0,3),'clean_gym',...A.dreamSteps.slice(3,A.dreamSteps.indexOf(step))]){
   const m=A.missions.find(a=>a.id===id);
   const action=A.storyEvents.includes(id)?{type:'adventure',adventure:'story',step:id,outcome:id==='first_brick'?'lost':['market_robber','docks_fight'].includes(id)?'won':undefined}:{type:'adventure',adventure:'mission',missionId:id,measured:{[m.metric]:m.thresholds[0]}};
   const r=await store.actionAsync(action);assert.ok(r.ok,id+': '+r.error);
  }
  const id=store.current().id;
  await p.addInitScript(({key,record,id,memory})=>{
   Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>memory,configurable:true});
   if(localStorage.getItem(key))return;
   localStorage.setItem(key,record);localStorage.setItem('gotr.adv.intro.'+id,'1');
   // The checkpoint is already after Bruno's offer, not a skip of the
   // Docks arrival film or of any authored dialogue at the destination.
   localStorage.setItem('gotr-scene-'+id+':dream_offer','1');
   localStorage.setItem('gotr-scene-dream_offer','1');
  },{key:store.key,record:data.get(store.key),id,memory:tier==='high'?8:2});
  await p.goto('http://127.0.0.1:'+server.address().port+'/' +(tier==='low'?'?gfx=low':''),{timeout:90000});
  await p.waitForFunction(film=>!!window.FreeWalk&&window.app?.engine?.coach?.anatomy&&window.StoryScenes?.sceneIds?.includes(film),spec.film,{timeout:120000});
  console.log('APP READY',tier);
  if(process.env.GOTR_SNAPSHOT_ONLY==='1')await p.evaluate(()=>{
   // Keep authentic simulation, progression, and controls. A CPU QA host
   // need not draw the whole city while this test exercises ticket entry.
   const build=FreeWalkTown.build;
   FreeWalkTown.build=(...a)=>{const t=build(...a);t.ready=async()=>true;return t;};
   app.engine.renderer.render=()=>{};app.engine.renderer.compile=()=>{};
  });
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:60000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:60000});
  console.log('CONTINUE TAPPED',tier);
  await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:120000});
  const at=await p.evaluate(target=>{
   const t=FreeWalk.qa.town, b=t.targets[target], r=FreeWalkCore.ARRIVE;
   for(let j=0;j<32;j++){
    const a=j*Math.PI/16,de=r+1.5,x=b.x+Math.sin(a)*de,z=b.z+Math.cos(a)*de;
    const valid=Array.from({length:10},(_,i)=>[x-Math.sin(a)*i*.27,z-Math.cos(a)*i*.27]).every(([x,z])=>t.grid.allowed(x,z)&&!t.blocked(x,z)&&!t.gymWallContact?.(x,z));
    if(!valid||!FreeWalk.qa.teleport(x,z))continue;
    FreeWalk.qa.yaw=a;
    return {...FreeWalk.snapshot(),point:{x,z}};
   }
   return null;
  },spec.target);
  assert.ok(at,'find walkable pre-arrival checkpoint');
  assert.equal(at.ticket,step);assert.equal(at.destination,spec.target);
  console.log('STREET CHECKPOINT',JSON.stringify({step,tier,point:at.point,ticket:at.ticket}));
  // This is the operator's genuine Map button (still works before arrival).
  if(process.argv.includes('--check-map')){
   await p.locator('.fw-exit').tap({timeout:90000});
   await p.locator('.fw-city-map .adv-live-back').tap({timeout:90000});
   assert.deepEqual(await p.evaluate(()=>FreeWalk.snapshot().s),at.s,'manual map back keeps the walk');
  }
  // Recreate a cold overview only if the street tries to open the Adventure
  // tab, NOT the shared renderer used for the gym film.
  await p.route('**/adventure/gloryland-map.js*',async route=>{
   await new Promise(resolve=>setTimeout(resolve,8000));
   await route.abort().catch(()=>{});
  });
  await p.evaluate(film=>{
   window.brunoHandoffQA={mapMounts:0,mapShown:false,loading:false,filmStarts:0};
   const state=brunoHandoffQA, render=AdventureUI.render, play=StoryScenes.play;
   AdventureUI.render=(ctx)=>{
    state.mapMounts++;
    const old=window.GlorylandMap;
    window.GlorylandMap=undefined;
    try {
     const out=render(ctx);
     state.mapShown=!!document.querySelector('dialog.game-home[open]')&&!document.querySelector('dialog.dream-scene[open]');
     state.loading=[...document.querySelectorAll('dialog.game-home[open] .adv-status')].some(e=>e.textContent.includes('Building Gloryland'));
     return out;
    }finally{window.GlorylandMap=old;}
   };
   StoryScenes.play=(id,...args)=>{if(id===film)state.filmStarts++;return play(id,...args);};
  },spec.film);
  const box=await p.locator('.fw-pad .fw-stick').boundingBox();
  const cdp=await p.context().newCDPSession(p),touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const f={id:1,x:Math.round(box.x+box.width/2),y:Math.round(box.y+box.height/2)};
  // Start the actual touch event from the stick, with the saved player
  // position still five metres away. No teleport or scripted arrival.
  await touch('touchStart',[f]);await touch('touchMove',[{...f,y:f.y-40}]);
  try {
   await p.waitForFunction(film=>brunoHandoffQA.mapMounts||(!FreeWalk.playing&&StoryScenes.playing===film),spec.film,{timeout:90000,polling:100});
  } finally {await touch('touchEnd',[]);}
  const state=await p.evaluate(()=>({...brunoHandoffQA,scene:StoryScenes.playing,contextLost:app.engine.renderer.getContext().isContextLost()}));
  console.log('HANDOFF',JSON.stringify(state));
  assert.equal(state.contextLost,false);
  if(legacy){
   assert.equal(state.mapMounts,1);assert.equal(state.mapShown,true);assert.equal(state.loading,true);assert.equal(state.scene,null);
  }else{
   assert.deepEqual(state,{mapMounts:0,mapShown:false,loading:false,filmStarts:1,scene:spec.film,contextLost:false});
   await p.waitForFunction(()=>DreamScenes.debug?.waiting===true,null,{timeout:180000});
   assert.deepEqual(await p.evaluate(step=>({
    owner:app.engine.fightIQDemo===DreamScenes.debug,
    sharedCanvas:app.engine.renderer.domElement.closest('dialog.dream-scene')?.open===true,
    prematureStoryWrite:StoryFlow.doneOf(ringfighterGame.store.game(),StoryFlow.find(step)),
    strayMap:!!document.querySelector('dialog.game-home[open], .fw-city-map'),
   }),step),{owner:true,sharedCanvas:true,prematureStoryWrite:false,strayMap:false});
   const film=p.locator('dialog.dream-scene[open]'),box=await film.boundingBox();
   const ack=await p.evaluate(()=>DreamScenes.debug.ack);
   await p.touchscreen.tap(Math.round(box.x+box.width*.5),Math.round(box.y+box.height*.55));
   await p.waitForFunction(prev=>DreamScenes.debug?.ack>prev,ack,{timeout:90000});
   assert.deepEqual(await p.evaluate(()=>({maps:brunoHandoffQA.mapMounts,films:brunoHandoffQA.filmStarts})),{maps:0,films:1});
  }
  assert.deepEqual(err,[]);
  console.log('PASS trusted post-Bruno venue arrival with cold overview capture',JSON.stringify(state));
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
