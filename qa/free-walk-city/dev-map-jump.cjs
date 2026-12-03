'use strict';
// Seeded disposable story state; all player actions use normal touchscreen controls.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('./serve.cjs');
const {CareerStore}=require('../../career-progress.js'),A=require('../../adventure-progress.js'),C=require('../../adventure/free-walk/free-walk-core.js');
(async()=>{
 const deployed=process.env.GOTR_MAP_JUMP_QA_URL,expected=process.env.GOTR_MAP_JUMP_QA_EXPECT;
 const server=deployed?null:await serve();
 const lang=process.env.GOTR_JUMP_LANG||'en',prod=process.env.GOTR_JUMP_PROD==='1';
 const gameUrl=deployed||'http://127.0.0.1:'+server.address().port+'/?gfx=low';
 const b=await chromium.launch({...(deployed&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{}),executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 try{
  const ctx=await b.newContext({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const data=new Map(),seed=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  seed.create('Disposable Docks Route QA',false,'lion');const id=seed.current().id;
  seed.transaction(()=>{const a=seed.game().adventure;a.story.done=A.dreamSteps.slice(0,A.dreamSteps.indexOf('fight_prep')+1);a.story.firstBrick='lost';a.missions.clean_gym={stars:3,plays:1,value:75};});
  for(let i=0;i<4;i++)seed.award({id:'fair-arcade-native-earned-'+i,profileId:id,species:'lion',mode:'rope',seconds:60,jumps:98});
  let coins=seed.wallet().coins;assert.ok(coins>=10);
  data.set(C.walkKey(id),JSON.stringify({step:'docks_fight',phase:'arrived',open:false,t:Date.now()}));
  data.set('gotr.adv.intro.'+id,'1');
  data.set(C.saveKey(id),C.serialize({x:276,z:52,ry:Math.PI/2}));
  data.set('shadowbox-language',lang);
  await ctx.addInitScript(kv=>{for(const [k,v] of kv)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);},[...data]);
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error('page:',e.message);});
  p.on('requestfailed',r=>{if(!r.failure()?.errorText.includes('ABORTED'))console.error(r.failure()?.errorText,r.url());});
  if(prod)await p.route('**/version.js?*',async route=>{
    const exact=await route.fetch();
    await route.fulfill({response:exact,body:(await exact.text()).replace("channel:'dev'","channel:'production'")});
  });
  await p.goto(gameUrl,{waitUntil:'domcontentloaded',timeout:50000});
  try {await p.waitForFunction(()=>!!window.FreeWalk&&window.app?.engine?.coach?.anatomy,null,{timeout:95000});}
  catch(error){console.log(await p.evaluate(()=>({url:location.href,state:document.readyState,walk:!!window.FreeWalk,town:!!window.FreeWalkTown,app:!!window.app,coach:!!window.app?.engine?.coach,boot:document.documentElement.dataset.boot})));throw error;}
  if(expected) assert.equal(await p.evaluate(()=>window.APP_VERSION?.number),expected);
  console.log('Booted',lang,await p.evaluate(()=>APP_VERSION));
  if(process.env.GOTR_NO_STREET_WARMUP==='1')await p.evaluate(()=>{
    // On software GL preserve the live city/collisions, but don't spend
    // several minutes compiling shaders for the street under the map.
    const build=FreeWalkTown.build;
    FreeWalkTown.build=(...args)=>{const t=build(...args);t.ready=async()=>true;return t;};
    app.engine.renderer.render=()=>{};
  });
  assert.equal(await p.evaluate(()=>app.lang),lang);
  assert.equal(await p.evaluate(()=>APP_VERSION.channel),prod?'production':'dev');
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:70000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:70000});
  await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:110000});
  const state=()=>p.evaluate(id=>{
    const {store}=ringfighterGame,snap=FreeWalk.snapshot();
    return {snap,story:store.game().adventure.story,coins:store.wallet().coins,missions:store.game().adventure.missions,
      saved:JSON.parse(localStorage.getItem(FreeWalkCore.saveKey(id))),
      scene:!!window.StoryScenes?.playing||!!document.querySelector('.story-scene[open]:not(.free-walk)')};
  },id);
  const before=await state();console.log('Street ready',JSON.stringify({s:before.snap.s,ticket:before.snap.ticket}));
  assert.deepEqual([before.snap.s.x,before.snap.s.z],[276,52]);assert.equal(before.snap.ticket,'docks_fight');
  await p.locator('.fw-exit').tap();
  const map=p.locator('.fw-city-map'),jump=map.locator('.adv-live-jump'),go=map.locator('.adv-live-go');
  await map.locator('.adv-canvas').waitFor({timeout:65000});
  assert.equal(await map.locator('.adv-canvas').count(),1);console.log('Map canvas ready');
  assert.equal(await jump.isVisible(),false);
  assert.equal(await go.isVisible(),false);
  assert.equal(await map.locator('.adv-live-actions').isVisible(),false);
  const dock=map.locator('[data-place=docks]');
  await dock.waitFor({state:'attached',timeout:65000});
  for(let i=0;i<4;i++){
    const b=await dock.boundingBox();
    if(b&&b.x>=0&&b.y>=0&&b.x+b.width<=393&&b.y+b.height<770)break;
    await map.locator('.adv-map-zoom').last().press('Enter');
    await p.waitForTimeout(250);
  }
  if(process.env.OUT){
    require('node:fs').mkdirSync(process.env.OUT,{recursive:true});
    await p.screenshot({path:process.env.OUT+'/gotr-map-before-'+lang+'.png'});
  }
  if(process.env.ATLAS_SHOW_MARKET==='1'){
    const market=map.locator('[data-place=market]');
    await market.tap({timeout:22000});await go.waitFor();await p.waitForTimeout(1150);
    assert.ok((await map.locator('.adv-live-caption').textContent()).includes('שוק'));
    await p.screenshot({path:process.env.OUT+'/atlas-market-he.png'});
    // Reopen the same 3D map so the docks are visible again after the Market camera focus.
    await map.locator('.adv-live-back').tap();
    await p.waitForFunction(()=>!FreeWalk.snapshot().mapOpen);
    await p.locator('.fw-exit').tap();await dock.waitFor({timeout:65000});
  }
  await dock.tap({timeout:22000});
  await go.waitFor();console.log('Dock pin selected');
  assert.equal(await go.isEnabled(),true);
  assert.deepEqual((await state()).snap.s,before.snap.s,'pin preview does not move the player');
  if(prod){assert.equal(await jump.count(),0);console.log('PASS production 393×852: normal Go remains; DEV jump is absent.');return;}
  await jump.waitFor();
  assert.equal(await jump.isEnabled(),true);
  const names={en:'Jump nearby (DEV)',he:'קפיצה ליעד (פיתוח)',ru:'Прыжок к цели (DEV)'};
  assert.equal(await jump.getAttribute('aria-label'),names[lang]);
  const bounds=await map.locator('button:visible').evaluateAll(all=>all.filter(b=>b.closest('.adv-live-actions,.adv-live-back,.adv-live-next')).map(b=>{
    const r=b.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom};
  }));
  assert.ok(bounds.length>=3&&bounds.every(b=>b.x>=0&&b.y>=0&&b.right<=393&&b.bottom<=852&&b.w>=44&&b.h>=44),JSON.stringify(bounds));
  if(process.env.OUT){
    require('node:fs').mkdirSync(process.env.OUT,{recursive:true});
    await p.waitForTimeout(1000);await p.screenshot({path:process.env.OUT+'/gotr-map-jump-'+lang+'.png'});
  }
  await jump.tap();
  await p.waitForFunction(()=>FreeWalk.playing&&!FreeWalk.snapshot().mapOpen);
  const after=await state();
  const landing=await p.evaluate(()=>{
    const t=FreeWalk.qa.town,p=FreeWalk.snapshot().s,q=t.targets.docks_quay;
    return {distance:Math.hypot(p.x-q.x,p.z-q.z),walkable:t.grid.allowed(p.x,p.z),target:q,position:p};
  });
  assert.ok(landing.walkable&&landing.distance>=4.99&&landing.distance<18,JSON.stringify(landing));
  assert.deepEqual(after.story,before.story);assert.deepEqual(after.missions,before.missions);
  assert.equal(after.coins,coins);assert.equal(after.scene,false);assert.equal(after.snap.launched,null);
  assert.equal(after.snap.ticket,before.snap.ticket);
  assert.ok(Math.hypot(after.saved.x-after.snap.s.x,after.saved.z-after.snap.s.z)<.02);
  // Tap the existing map again after landing; the map and current story marker
  // stay usable without starting an encounter or advancing the story.
  await p.locator('.fw-exit').tap();
  await map.locator('.adv-canvas').waitFor({timeout:65000});
  await map.locator('.adv-live-back').tap();
  await p.waitForFunction(()=>!FreeWalk.snapshot().mapOpen);
  const cdp=await ctx.newCDPSession(p),stick=await p.locator('.fw-pad .fw-stick').boundingBox();
  assert.ok(stick);
  const x=stick.x+stick.width/2,y=stick.y+stick.height/2;
  const touch=(type,ps)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:ps});
  await touch('touchStart',[{x,y}]);await touch('touchMove',[{x,y:y+24}]);
  await p.waitForFunction(({x,z})=>{const s=FreeWalk.snapshot()?.s;return s&&Math.hypot(s.x-x,s.z-z)>.15;},landing.position,{timeout:3500});
  await touch('touchEnd',[]);
  assert.equal(await p.locator('dialog.game-player-options[open]').count(),0,'no ghost tap on street options');
  assert.deepEqual(errors,[]);
  console.log('PASS DEV 393×852',lang,JSON.stringify(landing),'Docks pin → Jump → street; original mission/ticket/wallet unchanged; touch movement resumes');
 }finally{await b.close();if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}}
})().catch(e=>{console.error(e);process.exitCode=1;});
