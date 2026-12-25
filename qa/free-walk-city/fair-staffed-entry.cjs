'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require('playwright');
const root=process.env.GOTRFIX||require('node:path').resolve(__dirname,'../..'),{serve}=require(root+'/qa/free-walk-city/serve.cjs'),{CareerStore}=require(root+'/career-progress.js');
const A=require(root+'/adventure-progress.js'),C=require(root+'/adventure/free-walk/free-walk-core.js');
(async()=>{
 const server=await serve();let b;
 try{
 b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE||process.env.CHROME,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 for(const hour of (process.env.FAIR_TEST_HOUR?[process.env.FAIR_TEST_HOUR]:["morning","night"])){
  const ctx=await b.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
  const local=new Map(),storage={getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,String(v)),removeItem:k=>local.delete(k)};
  const seed=new CareerStore(storage);seed.create('Disposable Fair '+hour,false,'lion');
  const id=seed.current().id;
  if(hour==='night'){
   seed.transaction(()=>{const a=seed.game().adventure;a.story.done=A.dreamSteps.slice(0,A.dreamSteps.indexOf('fight_prep')+1);a.story.firstBrick='lost';a.missions.clean_gym={stars:3,plays:1,value:75};});
   local.set(C.walkKey(id),JSON.stringify({step:'docks_fight',phase:'arrived',open:false,t:Date.now()}));
  } else {
   assert.equal(seed.gameAction({type:'adventure',adventure:'story',step:'dream_arrival'}).ok,true);
   local.set(C.walkKey(id),JSON.stringify({step:'dream_gym_talk',phase:'arrived',open:false,t:Date.now()}));
  }
  if(hour!=='night')seed.award({id:'fair-fixture-'+hour,profileId:id,species:'lion',mode:'rope',seconds:60,jumps:98});
  let coins=seed.wallet().coins;assert.ok(hour==='night'?coins<5:coins>=5);
  local.set('gotr.adv.intro.'+id,'1');
  local.set(C.saveKey(id),C.serialize({x:89.48*3,z:-3.54*3,ry:Math.PI/2}));
  await ctx.addInitScript(items=>{for(const [k,v] of items)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);},[...local]);
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:45000});
  await p.waitForFunction(()=>!!window.FreeWalk&&window.app?.engine?.renderer,null,{timeout:120000});
  // Keep the native dialog and input stack, but avoid CPU software WebGL
  // starving input while the test also has independent matched render proof.
  if(process.env.GOTR_FAIR_INPUT_ONLY)await p.evaluate(()=>{
   app.engine.renderer.render=()=>{};
   const build=FreeWalkTown.build;
   FreeWalkTown.build=(...a)=>{const t=build(...a);t.ready=async()=>true;return t;};
  });
  console.log(hour+': ready for native menu');
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:70000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:70000});
  console.log(hour+': tapped Continue');
  await p.waitForFunction(()=>window.FreeWalk?.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:100000});
  console.log(hour+': town ready');
  const view=await p.evaluate(()=>{const t=FreeWalk.qa.town,f=FreeWalk.snapshot();return {time:f.time,position:f.s,walk:f.walk,active:t.hasFairAttendant('fair-maze'),attendants:t.snapshot().fairAttendants.ids};});
  assert.equal(view.time,hour);assert.equal(view.walk,null);assert.equal(view.active,true);
  assert.equal(view.attendants.length,15);
  const ring=()=>p.evaluate(()=>{
   const t=FreeWalk.qa.town,m=t.scene.getObjectByName('Fair maze ticket ground ring');
   return {visible:m.visible,colours:m.children.map(c=>c.material.color.clone().convertLinearToSRGB().toArray().map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('')),pos:m.position.toArray(),
    active:!!document.querySelector('.fw-maze:not([hidden])'),coins:ringfighterGame.store.wallet().coins};
  });
  await p.waitForFunction(()=>FreeWalk.qa.town.scene.getObjectByName('Fair maze ticket ground ring').visible);
  let cue=await ring();assert.deepEqual(cue.colours,['49301d','ffbf58']);
  assert.ok(cue.visible&&cue.active);assert.equal(cue.coins,coins);
  assert.equal(await p.evaluate(()=>FreeWalk.qa.teleport(86*FreeWalk.qa.town.S,-3.2*FreeWalk.qa.town.S)),true);
  await p.waitForFunction(()=>!document.querySelector('.fw-maze:not([hidden])'));
  cue=await ring();assert.ok(cue.visible&&!cue.active);assert.equal(cue.coins,coins);
  assert.equal(await p.evaluate(()=>{
   return FreeWalk.qa.teleport(89.48*FreeWalk.qa.town.S-3.05,-3.54*FreeWalk.qa.town.S);
  }),true);
  const pad=await p.getByRole('group',{name:'Movement stick (arrow keys or WASD)',exact:true}).boundingBox();
  assert.ok(pad);const x=Math.round(pad.x+pad.width/2),y=Math.round(pad.y+pad.height/2);
  const cdp=await ctx.newCDPSession(p);
  const dispatch=(type,dy=0)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y:y+dy,id:1}]});
  // A real captured finger owns the test drag. Align the QA camera only
  // after capture, not before teleport and multiple browser round trips:
  // the ordinary street camera can rotate in those intervening frames.
  await dispatch('touchStart');
  try{
   await p.waitForSelector('.fw-pad.active',{timeout:10000});
   const initial=await p.evaluate(()=>{FreeWalk.qa.yaw=-Math.PI/2;const f=FreeWalk.snapshot();return {s:f.s,yaw:f.yaw,heading:f.headingTarget};});
   assert.ok(initial.s.x<89.48*3-2.9,'native walk must begin outside the ring');
   await dispatch('touchMove',-Math.min(35,pad.height*.42));
   await p.waitForFunction(()=>Number(document.querySelector('.fw-pad.active .fw-glow')?.style.opacity)>.5,null,{timeout:10000});
   await p.waitForFunction(()=>FreeWalk.snapshot().s.x>=89.48*FreeWalk.qa.town.S-.25,null,{timeout:20000,polling:100});
  }finally{
   console.log(hour+': native walk '+JSON.stringify(await p.evaluate(()=>{const f=FreeWalk.snapshot();return {s:f.s,yaw:f.yaw,heading:f.headingTarget,perf:f.perf,pad:document.querySelector('.fw-pad')?.className,glow:document.querySelector('.fw-glow')?.style.opacity};})));
   await dispatch('touchEnd');await cdp.detach();
  }
  const stayed=await p.evaluate(()=>({money:ringfighterGame.store.wallet().coins,map:FreeWalk.snapshot().mapOpen,
   maze:document.querySelector('.fw-maze-active')!=null,pos:FreeWalk.snapshot().s.x}));
  assert.equal(stayed.money,coins);assert.equal(stayed.maze,false);assert.equal(stayed.map,false);
  assert.ok(stayed.pos<90*3,'touch walking entered ring but did not relocate to the paid start');
  await p.getByRole('button',{name:'Enter maze',exact:true}).tap({timeout:30000});
  assert.equal(await p.evaluate(()=>ringfighterGame.store.wallet().coins),coins);
  if(!process.env.GOTR_FAIR_INPUT_ONLY)await p.screenshot({path:(process.env.OUT||require('node:os').tmpdir())+'/'+hour+'-staffed-entrance.jpg',timeout:35000});
  const confirm=()=>p.getByRole('button',{name:'Pay 5 coins and start',exact:true});
  if(hour==='night'){
   await p.waitForTimeout(400);await confirm().tap();
   await p.getByText('You need 5 earned coins to enter.',{exact:true}).waitFor();
   assert.equal((await ring()).coins,coins);
   assert.ok((await ring()).visible&&!await p.locator('dialog.fw-maze-active').count());
   await p.getByRole('button',{name:'Cancel',exact:true}).tap();
   coins=await p.evaluate(async()=>{
    const store=ringfighterGame.store,p=store.current();
    await store.awardAsync({id:'night-qa-earned',profileId:p.id,species:'lion',mode:'rope',seconds:60,jumps:98});
    return store.wallet().coins;
   });
   assert.ok(coins>=5,'earned coins only');
   await p.waitForTimeout(400);await p.getByRole('button',{name:'Enter maze',exact:true}).tap();
  }
  await p.waitForTimeout(400);await confirm().tap();
  await p.locator('dialog.fw-maze-active').waitFor({timeout:30000});
  const paid=await p.evaluate(()=>{const walk=FreeWalk.snapshot();return {balance:ringfighterGame.store.wallet().coins,distance:walk.camDist,pitch:walk.camPitch,maze:walk.maze};});
  assert.equal(paid.balance,coins-5);assert.equal((await ring()).visible,false);
  assert.ok(Math.abs(paid.distance-9.7)<.05&&Math.abs(paid.pitch-1.12)<.02,'entry uses the new fixed wide overhead view: '+JSON.stringify(paid));
  if(!process.env.GOTR_FAIR_INPUT_ONLY)await p.screenshot({path:(process.env.OUT||require('node:os').tmpdir())+'/'+hour+'-inside.jpg',timeout:35000});
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({hour,view,paid,pass:true}));
  await ctx.close();
 }
 }finally{if(b)await b.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
