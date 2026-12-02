'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const {CareerStore}=require('../../career-progress.js');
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
  assert.ok((await store.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
  const id=store.current().id;
  // Same Old Town frame as the runtime fixture. Five metres from the
  // unchanged objective ring centre, on street rather than inside the wall.
  const ry=-.02,x0=159.60505933281556,z0=-130.26141645366727,x=x0-.35*Math.cos(ry)+16.4*Math.sin(ry),z=z0+.35*Math.sin(ry)+16.4*Math.cos(ry);
  await p.addInitScript(({key,record,id,x,z,memory})=>{
   Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>memory,configurable:true});
   if(localStorage.getItem(key))return;
   localStorage.setItem(key,record);localStorage.setItem('gotr.adv.intro.'+id,'1');
   localStorage.setItem('gotr.freewalk.v1.'+id,JSON.stringify({x,z,ry:Math.PI,t:Date.now()}));
  },{key:store.key,record:data.get(store.key),id,x,z,memory:tier==='high'?8:2});
  await p.goto('http://127.0.0.1:'+server.address().port+'/' +(tier==='low'?'?gfx=low':''),{timeout:90000});
  await p.waitForFunction(()=>!!window.FreeWalk&&window.app?.engine?.coach?.anatomy,null,{timeout:120000});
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
  const at=await p.evaluate(()=>{
   const {s,ticket}=FreeWalk.snapshot(), t=FreeWalk.qa.town,b=t.targets.bruno;
   const dx=b.x-s.x,dz=b.z-s.z,d=Math.hypot(dx,dz);
   // Face the actual doorway before the joystick gesture. An oblique
   // synthetic drag inside the forward deadband is intentionally snapped
   // straight ahead; it is not a reproducible way to enter this doorway.
   FreeWalk.qa.yaw=Math.atan2(-dx,-dz);
   return {s,d,ticket,tier:t.tier,target:b,contact:!!t.gymWallContact?.(b.x,b.z),walkable:t.grid.allowed(b.x,b.z)};
  });
  console.log('CITY READY',JSON.stringify(at));
  assert.equal(at.tier,tier);assert.equal(at.ticket,'dream_gym_talk');
  assert.ok(at.d>4.7&&at.d<5.1&&at.walkable&&!at.contact,JSON.stringify(at));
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
  await p.evaluate(()=>{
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
   StoryScenes.play=(id,...args)=>{if(id==='dream_gym_talk')state.filmStarts++;return play(id,...args);};
  });
  const box=await p.locator('.fw-pad .fw-stick').boundingBox();
  const cdp=await p.context().newCDPSession(p),touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const f={id:1,x:Math.round(box.x+box.width/2),y:Math.round(box.y+box.height/2)};
  // Start the actual touch event from the stick, with the saved player
  // position still five metres away. No teleport or scripted arrival.
  await touch('touchStart',[f]);await touch('touchMove',[{...f,y:f.y-40}]);
  try {
   await p.waitForFunction(()=>brunoHandoffQA.mapMounts||(!FreeWalk.playing&&DreamScenes.playing==='dream_gym_talk'),null,{timeout:90000,polling:100});
  } finally {await touch('touchEnd',[]);}
  const state=await p.evaluate(()=>({...brunoHandoffQA,scene:DreamScenes.playing,contextLost:app.engine.renderer.getContext().isContextLost()}));
  console.log('HANDOFF',JSON.stringify(state));
  assert.equal(state.contextLost,false);
  if(legacy){
   assert.equal(state.mapMounts,1);assert.equal(state.mapShown,true);assert.equal(state.loading,true);assert.equal(state.scene,null);
  }else{
   assert.deepEqual(state,{mapMounts:0,mapShown:false,loading:false,filmStarts:1,scene:'dream_gym_talk',contextLost:false});
   await p.waitForFunction(()=>DreamScenes.debug?.waiting===true,null,{timeout:180000});
   assert.deepEqual(await p.evaluate(()=>({
    owner:app.engine.fightIQDemo===DreamScenes.debug,
    sharedCanvas:app.engine.renderer.domElement.closest('dialog.dream-scene')?.open===true,
    prematureStoryWrite:AdventureProgress.dreamDone(ringfighterGame.store.game(),'dream_gym_talk'),
    strayMap:!!document.querySelector('dialog.game-home[open], .fw-city-map'),
   })),{owner:true,sharedCanvas:true,prematureStoryWrite:false,strayMap:false});
   const film=p.locator('dialog.dream-scene[open]'),box=await film.boundingBox();
   const ack=await p.evaluate(()=>DreamScenes.debug.ack);
   await p.touchscreen.tap(Math.round(box.x+box.width*.5),Math.round(box.y+box.height*.55));
   await p.waitForFunction(prev=>DreamScenes.debug?.ack>prev,ack,{timeout:90000});
   assert.deepEqual(await p.evaluate(()=>({maps:brunoHandoffQA.mapMounts,films:brunoHandoffQA.filmStarts})),{maps:0,films:1});
  }
  assert.deepEqual(err,[]);
  console.log('PASS trusted Bruno arrival with cold overview capture',JSON.stringify(state));
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
